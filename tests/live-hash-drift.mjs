#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/live-hash-drift.mjs — DOES PRODUCTION CARRY THE FUNCTION BODIES THE
//                             REPO BELIEVES IT CARRIES?
//
//   node tests/live-hash-drift.mjs               the credential-free half (CI)
//   node tests/live-hash-drift.mjs --list        the tracked set + how it was derived
//   node tests/live-hash-drift.mjs --selftest    plant defects, require each caught
//   node tests/live-hash-drift.mjs --mutate      plant defects in the REAL migrations
//   node tests/live-hash-drift.mjs --live-sql            read-only SQL for production
//   node tests/live-hash-drift.mjs --live-compare r.json grade a saved result
//   node tests/live-hash-drift.mjs --live                fetch + grade in one step
//   node tests/live-hash-drift.mjs --codediff [name]     is a divergence only comments?
//   node tests/live-hash-drift.mjs --write [--no-live] [--out f]   re-seed the baseline (--out: a preview file)
//
// ── THE FAILURE THIS EXISTS TO KILL ─────────────────────────────────────────
// 2026-08-30: the renown-faucet migration RAN ON PRODUCTION while the repo went
// on recording it as staged for a full day. Nothing in this repository compared
// repo belief against a live function body, and three separate mechanisms that
// look like they would have are each blind to it:
//
//   · tests/schema-drift.mjs fingerprints SIGNATURES, not bodies. Its own header
//     names this as blind spot (C): "a signature-identical / behaviour-different
//     function is invisible here."
//   · supabase_migrations.schema_migrations is FROZEN on this project — applies
//     go through execute_sql, so the platform's own ledger records nothing.
//   · The hash pins inside the migrations (c_baseline / c_self / c_applied) fire
//     only AT APPLY TIME. They answer "may I install?", never "what is installed
//     right now?", and a body that drifts between two applies is unobserved
//     until the next migration happens to touch it.
//
// So "what the repo thinks is deployed" was PROSE. This file makes it a MEASURED
// FACT, and the baseline diff becomes the deployment record the project does not
// otherwise keep.
//
// ── RED IN BOTH DIRECTIONS ──────────────────────────────────────────────────
// A one-way check ("prod still matches") rots the moment the repo moves. Every
// arm below is symmetric:
//   live         a tracked body on production is not the md5 the baseline records
//   live-missing the baseline expects a body on production and it is not there
//   live-unexpected  the baseline records a body as ABSENT (its migration is
//                staged) and production HAS it — i.e. THE NAMED FAILURE: a
//                staged migration was applied and nobody updated the repo
//   live-extra   production carries a signature under a tracked NAME that the
//                baseline does not list. This is the OVERLOAD class: a pin names
//                hr_credit_kills__ungated(int,text,bigint,text) exactly, and a
//                hand-added five-argument overload is invisible to it while
//                being what PostgREST might resolve
//   live-unknown production carries a public function under a name the baseline
//                has never recorded and the chain does not drop: a body applied
//                by hand, or by a migration the repo does not hold. A rebuild
//                from the repo would not have it
//   replay       the repo chain no longer rebuilds to the body the baseline
//                records — a migration FILE was edited after it was applied
//   replay-missing / replay-extra  the same two directions, repo-side
//   untracked    the sweep derived a hash-pinned / programmatically-patched
//                function that has no baseline entry at all, or the replayed
//                chain END builds a public function no baseline entry records
//                (rule `catalog`, below)
//   unexplained  an entry whose live and replay hashes disagree with no reason
//                recorded. Silence is not a measurement
//   encoding     a production body carries double-encoded UTF-8 (see §ENCODING)
//
// ── THE TRACKED SET IS DERIVED, NOT HAND-GUESSED ────────────────────────────
// `sweep()` reads supabase/migrations/** and returns every function whose LIVE
// BODY the repo has an opinion about, by four rules — see RULES below. A hand
// list would be one migration away from being wrong, and the function that fell
// off it would be exactly the one nobody was watching. 2027-01-15 proved it: the
// applied hr_social_resolve fix was restated by ONE file and pinned by
// `md5(prosrc) … where oid = '<sig>'::regprocedure`, a shape the pin rule did not
// read, so 214 tracked names did not include it. Rule `restate` now tracks every
// body a migration in the apply order creates or replaces. The sweep additionally
// FAILS AS A HARNESS ERROR if a file uses pg_get_functiondef and yields no
// signature: a new patcher idiom must be taught to the sweep loudly, never drop
// a function silently. (The "a bug that was never planted is the same defect as
// a probe that is always null" rule, from schema-drift.mjs.)
//
// ── RULE `catalog`: WHAT THE TEXT CANNOT NAME, THE CATALOGUE DOES (2026-11-14) ─
// Every rule above reads migration TEXT, and some bodies are never written under
// their own name. The first restore drill (tools/restore-drill.local.mjs, V7)
// found clan_feast_call__ungated answering all_xp 0.01-0.04 on production and
// 0.08-0.18 from the repo: 2026-08-11-authenticated-surface-lockdown.sql made it
// with `execute format('alter function %s rename to %I', …)` from a jsonb list
// (the A9 gate), no file ever wrote `create function public.clan_feast_call__ungated(`,
// and so 15 bodies the chain builds were measured by nobody: 13 A9 `__ungated`
// twins and 2 supabase/schema.sql bodies (handle_new_user, sync_profile_clan).
// The measurement therefore no longer filters by name. Both sides hash EVERY
// public function or procedure that no extension owns, and a body the replayed
// chain END builds with no baseline entry is `untracked` whatever idiom made it;
// a production body under a name nobody records is `live-unknown`. Teaching the
// sweep one more idiom would fix this rename and miss the next shape.
//
// ── NORMALISATION: '[[:space:]]+', NEVER '\s+' ──────────────────────────────
// The hash is md5(regexp_replace(pg_get_functiondef(oid), '[[:space:]]+', ' ',
// 'g')) and it is computed IN SQL on both sides, never reimplemented in JS.
// The class must be the POSIX one. Measured 2026-08-29 by the kill-daily
// migration: the same '\s+' expression normalised whitespace on production and
// ATE EVERY LETTER `s` under the PGlite replay, producing two different hashes
// for one identical body — a backslash class in a single-quoted literal is
// parsed differently depending on standard_conforming_strings and the two
// runtimes do not agree. Collapsing [[:space:]]+ also subsumes the CR problem
// (production stores bodies applied from a CRLF working copy with CRLF in them),
// so no separate chr(13) strip is needed and none is done.
//
// The consequence, stated: this hash is WHITESPACE- AND COMMENT-SENSITIVE. A
// comment added to a migration file after it was applied moves the replay hash
// and not the live one, and that is a true divergence — the repo and the
// database really are different text. It is graded, not ignored: the entry
// carries agree:false plus a `why` that says what was measured.
//
// ── §ENCODING: A REAL DEFECT, FOUND BY THIS GUARD'S FIRST MEASUREMENT ───────
// hr_put_client_state__ungated is on production with its box-drawing comment
// characters DOUBLE-ENCODED (`── THE AUTHORITY DENY-LIST` stored as
// `â€œ...`-class bytes). Its executable code is byte-identical to the repo, so it
// is cosmetic TODAY — but it proves at least one apply path mangled UTF-8, and
// the same path applied to a string literal (an error code, a jsonb key, an item
// id) is a behaviour change that no test in this repo would see. Probe is
// backslash-free and literal-free on purpose: position(chr(226) …), because chr()
// cannot be re-broken by the very encoding problem it looks for. Measured on
// nezapsylztqbbwuwembx 2026-08-30: 1 of 264 functions, and 0 for chr(195)/chr(194).
//
// ── WHAT TO DO WHEN THIS GOES RED — THE RITUAL ──────────────────────────────
// It is SUPPOSED to go red when you author a migration that patches a tracked
// body: the repo's belief just moved and nobody has said whether the database
// moved with it. Never edit a hash to clear it. Instead:
//
//   the migration is STAGED, not applied yet
//     node tests/live-hash-drift.mjs --write --no-live
//     …then replace the `REVIEW …` placeholder --write leaves in `why` with what
//     you actually measured. The placeholder is TREATED AS NO REASON, so the
//     guard stays red until the sentence is real.
//
//   the migration has been APPLIED to production
//     node tests/live-hash-drift.mjs --live --write
//     …and let the baseline diff be the deploy record in the commit.
//
//   live and replay disagree and you do not know why
//     node tests/live-hash-drift.mjs --codediff <name>
//     …which strips SQL comments from both bodies and says whether the
//     executable text is identical. If it is NOT, production is running
//     different code from the repo: that is an incident, not a docs gap.
//
// Exit: 0 green · 1 a real problem · 2 a harness problem.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-14, step "Live-hash drift — the repo's belief about deployed bodies"):
//  MOVED FROM db-replay-2 2026-11-28 (lane/ci-midnight-shard), the pair together: db-replay-2 took 42.4 of 47 min on
//  run 46132371081 (90%), these two 13.5 of it; this job had room once the UTC midnight shard left (34.0 -> ~7.7 of 39).
//  ...AND DOES PRODUCTION CARRY THE BODIES THE REPO BELIEVES IT CARRIES?
//  schema-drift fingerprints SIGNATURES; its own header names function
//  BODIES as blind spot (C). On 2026-08-30 the renown-faucet migration ran
//  on production while the repo went on recording it as staged for a full
//  day, and nothing in this repository could have said so: the platform's
//  migration ledger is frozen (applies go through execute_sql) and the
//  migrations' own md5 pins fire only at APPLY time — they answer "may I
//  install?", never "what is installed right now?".
//
//  This is the credential-free half. It DERIVES every hash-pinned and
//  programmatically-patched function from supabase/migrations/** — never a
//  hand list, which would be one migration from being wrong, and the
//  function that fell off it is the one nobody is watching — replays the
//  chain, and fails if the repo no longer rebuilds to the body the baseline
//  records. --selftest plants 16 defects (a mutated live hash, a deleted
//  baseline entry, a prod-only OVERLOAD of a hash-pinned function, a STAGED
//  migration found applied, a truncated paste, an unexplained divergence,
//  --write's own REVIEW placeholder left in place, two unreadable patcher
//  idioms) and requires each to be caught by the NAMED assertion written
//  for it, after a false-positive floor check. --mutate plants three in the
//  REAL migration text, including a comment edited into a body after it was
//  applied — invisible to every other guard in this repo.
//
//  The PRODUCTION half (--live / --live-sql / --live-compare / --codediff)
//  is deliberately NOT here: the repository is public and this job runs npm
//  lifecycle scripts, so no database credential belongs in it. It is an
//  operator ritual — run it before any migration, restore or cutover step.
// ════════════════════════════════════════════════════════════════════════

import { readFile, writeFile, readdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir, tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { ROOT, bootReplay, manifest } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';

const MIGDIR = join(ROOT, 'supabase', 'migrations');
const BASELINE = join(ROOT, 'tests', 'live-hash-drift.baseline.json');
const PROJECT = 'nezapsylztqbbwuwembx';
const argv = process.argv.slice(2);

const harness = (msg) => { const e = new Error(msg); e.harness = true; return e; };

// ── THE FLOOR ──────────────────────────────────────────────────────────────
// Named by the server-authority program rather than derived, because a function
// can be load-bearing without any migration reading its body back. Each entry
// states WHY it is here so the list can be argued with instead of inherited.
const FLOOR = {
  hr_apply: 'the only writer; every delta is re-validated here',
  hr_rpc_gate: 'the rate bucket every client-callable RPC passes through',
  hr_state_of: 'the envelope the client renders; a dropped key is a reset field',
  hr_credit_kills__ungated: 'kill credit — the renown faucet lived here',
  hr_renown_of: 'scores renown, which gates hr_claim_rank and renownAllXp',
  hr_claim_daily__ungated: 'pays gold on a server-owned catalogue',
  hr_claim_quest__ungated: 'pays gold on a server-owned catalogue',
  hr_accept_bounty__ungated: 'sets the required-kill count a turn-in is graded on',
  hr_create_character: 'mints the starting kit',
  hr_import_apply: 'the cutover importer — writes a whole character',
  hr_set_auto_eat: 'the food/pct authority the accrual engine prices survival on',
  hr_tick_settle: 'the world-tick fence — the ONE door the scheduler pays through '
    + '(shadow today, money at M2). Restated by two files and read by a third with '
    + 'no signature literal since the M5 e4 fix, so no other rule tracks it (2026-09-23)',
  hr_credit_combat_xp__ungated: 'mints XP from a client-reported fight. One '
    + 'authoring migration and no hash pin, so nothing else in this repo would '
    + 'notice a later file restating it',
};

const RULES = {
  restate: 'a migration in the APPLY order creates or replaces this body '
         + '(`create [or replace] function public.<name>(`): every body the chain authors '
         + 'is a body production is believed to carry (2027-01-15, hr_social_resolve)',
  pin: 'a migration READS this body back with pg_get_functiondef or prosrc — to hash-pin it '
     + '(c_baseline/c_self/c_applied, a §0 md5) or to patch it programmatically at an anchor',
  chain: 'restated by three or more migrations, so the repo alone cannot name which '
       + 'revision is installed (the b484-b487 "a later file silently deletes a '
       + 'hardening" class)',
  floor: 'named by the server-authority program — see FLOOR in this file',
  catalog: 'MEASURED, not read: the replayed chain END builds this public function and no rule above '
         + 'derives it (an A9 `__ungated` twin made by `alter function … rename to`, a supabase/schema.sql '
         + 'body, a format()-built create). Listed only by a replay, so --list cannot show these (2026-11-14)',
};

const RULES_DROP = 'a name marked [DROPPED] is derived by a rule above but a migration that '
  + 'applies AFTER its last create/patch drops it. No baseline entry is expected; it is still '
  + 'MEASURED on both sides, so a drop that did not take goes red.';

// ════════════════════════════════════════════════════════════════════════
// THE SWEEP
// ════════════════════════════════════════════════════════════════════════
const SIGLIT = /^public\.[a-z_][a-z0-9_]*\([^()]*\)$/;
const CHAIN_AT = 3;

/** Strip whole-line `--` comments so prose about a function is not a hit. */
const codeOnly = (src) => src.replace(/\r\n/g, '\n').split('\n')
  .filter((l) => !/^\s*--/.test(l)).join('\n');

/* ── COMMENTS READ AS A LEXER READS THEM (2026-12-04, 1129-press-keys-hold.sql) ────────────────────────────────────────
   codeOnly() drops every line that starts with `--`, which is right for prose and wrong inside a STRING: 1129's splice anchor
   ends on a body comment line (`  -- THE STACKS, in list order,$a$,`), so the line went and took the `$a$` that closes the
   anchor with it; the VALUES list no longer parsed, the splice read as a patch of anything (`all`) and every name 1129 calls
   or pins (hr_intent_replay, hr_note_rejection, hr_social_name, hr_social_resolve) was credited to it. The attribution
   reader now reads this instead: a `--` comment or a block comment becomes spaces (newlines kept, so offsets and line
   anchors hold) only where it IS a comment. In a file, `$tag$` opens a body that is CODE (a function or a do block), and
   inside it a single-quoted string or another `$tag$` is a STRING, kept whole, comment-looking text and all. The tracking
   rules keep codeOnly() (unchanged: no body leaves or joins the tracked set). */
export function sqlCode(src) {
  const s = String(src).replace(/\r\n/g, '\n');
  let out = '';
  let body = null;   // the tag of the code body we are in, or null at file level
  const blank = (t) => t.replace(/[^\n]/g, ' ');
  for (let i = 0; i < s.length;) {
    const ch = s[i];
    if (ch === '-' && s[i + 1] === '-') { const e = s.indexOf('\n', i); const j = e < 0 ? s.length : e; out += blank(s.slice(i, j)); i = j; continue; }
    if (ch === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); const j = e < 0 ? s.length : e + 2; out += blank(s.slice(i, j)); i = j; continue; }
    if (ch === "'") {
      let j = i + 1;
      while (j < s.length && !(s[j] === "'" && s[j + 1] !== "'")) j += s[j] === "'" ? 2 : 1;
      out += s.slice(i, j + 1); i = j + 1; continue;
    }
    const tag = ch === '$' ? /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(s.slice(i, i + 64)) : null;
    if (tag) {
      if (body === null) { body = tag[0]; out += tag[0]; i += tag[0].length; continue; }        // a body opens: code
      if (tag[0] === body) { body = null; out += tag[0]; i += tag[0].length; continue; }        // the body closes
      const close = s.indexOf(tag[0], i + tag[0].length);                                       // a string inside the body
      const j = close < 0 ? s.length : close + tag[0].length;
      out += s.slice(i, j); i = j; continue;
    }
    out += ch; i += 1;
  }
  return out;
}

/* ── AN ABSENCE ASSERTION (2027-04-24-tower-climb.sql §10a, lane/fix135-drift-absent) ─────────────────────
   `if to_regclass('public.tower_landings') is not null or to_regprocedure('public.hr_tower_starts(uuid,integer)')
   is not null then raise …` says the file needs that body GONE. The loop over-collect below took the literal as a
   pin target, and since neither production nor the replay has ever carried hr_tower_starts, --live --write could
   never seed it: a permanent `untracked`. Such a literal is a mention, not a read, and the loop rules skip it.
   Believed only as far as measured, as a drop is: the name is then derived by nothing, so if the chain END still
   builds it, rule `catalog` reports it untracked (selftest absent_but_built_is_red). Read narrowly: the literal sits
   in an `if`/`elsif` condition that is a pure `or` chain (an `and` anywhere makes the absence conditional, a `not`
   can make it a presence check: either way the literal is taken) and the `then` raises. No `is null`-negated form
   (`not (to_regprocedure('…') is null)`) exists in the chain (grep, 2026-11-17), so none is read.
   Returns the offsets of the opening quotes of such literals in `sql`. */
export function absenceLiterals(sql) {
  const at = new Set();
  for (const m of sql.matchAll(/to_regprocedure\(\s*'public\.[a-z_][a-z0-9_]*\([^']*\)'\s*\)\s*is\s+not\s+null\b/gi)) {
    const ifs = [...sql.slice(0, m.index).matchAll(/\b(?:els)?if\b/gi)];
    const head = ifs[ifs.length - 1];
    if (!head) continue;
    const then = /\bthen\b/i.exec(sql.slice(m.index));
    if (!then) continue;
    /* the condition from its `if` to its `then`, `is not null` aside: any `and`, any other `not` (a negated group
       turns the raise into a presence check) or a statement boundary, and the literal is taken */
    const cond = sql.slice(head.index + head[0].length, m.index + then.index).replace(/\bis\s+not\s+null\b/gi, ' ');
    if (/;|\bthen\b|\band\b|\bnot\b/i.test(cond)) continue;
    if (!/^then\s+raise\b/i.test(sql.slice(m.index + then.index))) continue;
    at.add(m.index + m[0].indexOf("'"));
  }
  return at;
}

// ── A DELIBERATE DROP (2026-09-07-drop-dead-server-objects.sql) ────────────
// Before this grammar existed the sweep could only ever ADD a function to the
// tracked set. 2026-09-07 dropped eleven dead server objects, two of them
// tracked (clan_upkeep_pay, hr_import_apply); after the live re-measure their
// baseline entries were correctly gone — they exist neither on production nor
// in the replay — and the sweep went on DERIVING them from their creating
// migrations, so `untracked` fired forever on two functions that no longer
// exist. A guard that cannot be told "this is gone" is a guard that gets its
// red edited away.
//
// The grammar is ONE shape and deliberately narrow:
//     drop function [if exists] [public.]name[(args)] [cascade|restrict] ['] ;
// (the trailing quote is the `execute 'drop function public.x()';` form, which
// is a real drop). Anything else — a comma-separated multi-drop, an argument
// list with nested parens, a name built by format() — is a LOUD harness error,
// exactly like the unreadable-patcher rule above: a drop the sweep half-reads
// would remove a body from the tracked set silently, which is the one failure
// this file cannot afford. Do not widen it to a match-all.
//
// The DECISION is ordering, and the order is the APPLY order
// (tests/schema-apply-order.json), never the filename order — filename order
// does not replay (schema-replay.mjs header). A name is dropped only when its
// last drop applies AFTER its last create-or-replace / patch; a name dropped
// and later re-created (or re-created in the SAME file) stays tracked. A
// dropped name is not deleted from the tracked set: it keeps being MEASURED on
// both sides, so if production or the replay still carries it, the drop is
// reported rather than believed (see classifyLive/classifyReplay).
const DROP_STMT = /\bdrop\s+function\s+(?:if\s+exists\s+)?(?:public\.)?([a-z_][a-z0-9_]*)\s*(\([^()]*\))?\s*(?:cascade|restrict)?\s*'?\s*;/gi;
const DROP_ANY = /\bdrop\s+function\b/gi;
/* A SESSION-TEMP DROP (2026-11-27-account-depot.sql: `drop function if exists pg_temp.hr_depot_fold(uuid);`) removes a
   scratch function the file created in pg_temp for its own work: never a public, tracked body. It is READ (so it is not
   "a shape sweep() cannot read") and records NOTHING. Only the one-name, schema-qualified pg_temp form is accepted; a
   multi-drop mixing pg_temp and public names still fails as unreadable. */
const DROP_TEMP = /\bdrop\s+function\s+(?:if\s+exists\s+)?pg_temp\.[a-z_][a-z0-9_]*\s*(?:\([^()]*\))?\s*(?:cascade|restrict)?\s*'?\s*;/gi;

// ── A DROP NAMES A SIGNATURE, NOT A NAME (K18, 2026-10-17) ─────────────────
// `drop function public.x(uuid, integer)` removes ONE overload. Until this the
// decision was by NAME, so 2026-10-22-hunt-sessions-delete-away.sql dropping the
// pointer-era hr_hunt_analyzer(uuid, integer) marked the name DROPPED while the
// C2 body hr_hunt_analyzer(p_slot integer, p_session uuid) lives on production:
// --list said "no baseline entry expected" for a live, hash-pinned body. So
// every build and every drop now carries an identity KEY (the argument TYPES,
// canonicalised as pg_get_function_identity_arguments states them; names,
// defaults and OUT args stripped). A drop with no argument list drops every
// overload ('*'); a build whose signature the sweep cannot read (a proname-only
// read) builds EVERY key, the fail-closed direction: it can keep a name
// tracked, never retire one. A name is DROPPED only when every key the chain
// builds is dropped after its own last build.
const TYPE_HEADS = new Set(['double', 'character', 'timestamp', 'time', 'bit', 'interval']);
const TYPE_ALIAS = new Map([
  ['int', 'integer'], ['int4', 'integer'], ['int8', 'bigint'], ['int2', 'smallint'],
  ['bool', 'boolean'], ['timestamptz', 'timestamp with time zone'],
  ['timestamp', 'timestamp without time zone'], ['float8', 'double precision'],
  ['float4', 'real'], ['decimal', 'numeric'], ['varchar', 'character varying'],
  ['timetz', 'time with time zone'],
]);
/** Identity key of an argument list: 'p_slot int, p_at timestamptz default now()' -> 'integer,timestamp with time zone'. */
export function argKey(list) {
  const inner = String(list).trim().replace(/^\(/, '').replace(/\)$/, '');
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of inner) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  const out = [];
  for (let a of parts) {
    a = a.toLowerCase().replace(/\s+/g, ' ').trim()
      .replace(/\sdefault\s[\s\S]*$/, '').replace(/\s*=[\s\S]*$/, '').trim();
    let toks = a.split(' ');
    if (toks[0] === 'out') continue;                     // not part of the identity
    if (['in', 'inout', 'variadic'].includes(toks[0])) toks = toks.slice(1);
    if (toks.length > 1 && !TYPE_HEADS.has(toks[0].replace(/\[\]$/, ''))) toks = toks.slice(1);
    let t = toks.join(' ').replace(/^public\./, '').replace(/\s*\([^)]*\)/g, '');
    const arr = /\[\]$/.test(t) ? '[]' : '';
    t = t.replace(/\[\]$/, '');
    t = TYPE_ALIAS.get(t) || t;
    out.push(t + arr);
  }
  return out.join(',');
}
/** The argument list opening at sql[open] === '(', balanced, so a default like now() survives. */
function argsAt(sql, open) {
  let depth = 0;
  for (let i = open; i < sql.length; i += 1) {
    if (sql[i] === '(') depth += 1;
    else if (sql[i] === ')') { depth -= 1; if (depth === 0) return sql.slice(open, i + 1); }
  }
  return null;
}
const sigKey = (lit) => { const m = /\(([\s\S]*)\)$/.exec(lit); return m ? argKey(m[1]) : '*'; };

/**
 * file -> position in the APPLY order. Files that never apply (the manifest's
 * `excluded`, or anything absent from it) get -1: their drops are ignored,
 * which is the fail-closed direction — an ignored drop leaves a body TRACKED.
 */
async function applyOrder(sources) {
  if (sources) {
    const k = [...sources.keys()].sort();
    return new Map(k.map((f, i) => [f, i]));
  }
  const m = await manifest();
  const seq = [...(m.pre_schema || []), ...m.order];
  return new Map(seq.map((f, i) => [f, i]));
}

// ── ATTRIBUTION: A READ IS NOT A TOUCH (2026-09-22) ────────────────────────
// `touched_by` is not decoration. tests/apply-order-honesty.mjs grades every
// migration note against it with one rule: the LAST file in the apply order
// that touches a tracked body, with production carrying what the chain builds,
// is EVIDENCED-LIVE. So a file earns a place in that list only by RESTATING the
// body — by a literal `create or replace function public.<name>`, or by the
// anchored-patch idiom (read the installed definition with pg_get_functiondef,
// edit it at an anchor, `execute` the result; 2026-08-23-modal-goal-claims.sql
// §5). A pg_get_functiondef read that only ASSERTS on the text — a hash pin, a
// property check, a comparison — installs nothing and must not be attributed.
//
// Measured 2026-09-22: 2026-09-22-frame-push-channel.sql creates hr_frame_topic,
// hr_frame_emit and a trigger, and reads hr_tick_settle's installed source in
// its §4 self-check to assert that the shadow branch returns before hr_apply. It
// restates hr_tick_settle nowhere. Attributing that read made a STAGED file the
// last toucher of a body production already agreed with, and apply-order-honesty
// called an honest note `stale-staged` — a false APPLIED verdict out of the very
// guard that exists to catch that lie in the other direction.
//
// The body stays TRACKED either way: rule `pin` is unchanged, because a body the
// repo reads back is a body the repo has an opinion about, and shrinking the
// tracked set is the one failure this file cannot afford. Only the ATTRIBUTION
// narrows.

/* An `execute` whose SQL is built from variables — the anchored-patch idiom.
   A literal-headed execute states its own kind (`execute 'alter …'`,
   `execute $t$…$t$`, `execute format('select …', …)`) and cannot be carrying a
   body read back at runtime; a literal `create or replace function` inside one
   is already attributed precisely by `authored`. `execute function|procedure` is
   the CREATE TRIGGER clause, not a statement — reading it as one is what would
   re-attribute the frame-push read above. */
const EXEC_STMT = /^[ \t]*execute[ \t\r\n]+(?!function\b|procedure\b)([\s\S]{0,600}?);/gim;
const EXEC_LITERAL_HEAD = /^\s*(?:format\s*\(\s*)?(?:'|\$[a-z0-9_]*\$)/i;

/* ── ONE BLOCK, ONE SCOPE (2026-11-19, set/v0.2.141) ───────────────────────────
   A PL/pgSQL variable lives in its own `do $tag$ … $tag$` (or function) body. Read as one namespace, a file
   whose §0 checks pins in a LOOP (`v_def := pg_get_functiondef(v_r.fn::regprocedure)`, a signature nothing
   resolves) and whose §2 patches a named body in ANOTHER block (its own `v_def`, then `execute`) looked like a
   loop-driven patcher: `all`, so every literal the file names was attributed. 2027-05-17-scaled-best.sql
   names hr_scaled_hunt_of only in a §0 existence check (`to_regprocedure('…') is null`) and was made its
   last toucher: apply-order-honesty called its honest STAGED note `stale-staged`. Each top-level
   dollar-quoted body is now read alone (anything outside them is one more scope); a real loop-driven
   patcher reads and executes in ONE block and is still `all`. The body stays TRACKED (rule `pin`). */
export function plpgsqlScopes(sql) {
  const scopes = [];
  let outer = '';
  let at = 0;
  const open = /\$([A-Za-z_][A-Za-z0-9_]*)?\$/g;
  for (let m = open.exec(sql); m; m = open.exec(sql)) {
    const close = sql.indexOf(m[0], m.index + m[0].length);
    outer += sql.slice(at, m.index) + '\n';
    scopes.push(sql.slice(m.index + m[0].length, close < 0 ? sql.length : close));
    at = close < 0 ? sql.length : close + m[0].length;
    open.lastIndex = at;
  }
  outer += sql.slice(at);
  return [outer, ...scopes];
}

/**
 * Which tracked bodies does THIS file restate through the anchored-patch idiom?
 * @param {string} sql the file, `--` lines already stripped
 * @returns {{names:Set<string>, all:boolean}} `all:true` means the file patches
 *   but the patched signature cannot be read statically (a loop-driven patcher,
 *   or an `execute` of a variable nothing in its block connects to a body read).
 *   Every body the file reads is then attributed — the over-collection the sweep
 *   has always preferred over a silent miss, and the direction that keeps the
 *   apply-order guard LOUD rather than quiet. Each block is its own scope (above).
 */
export function anchoredPatches(sql, { oneScope = false, settings = true, values = true } = {}) {
  const names = new Set(), copied = new Set();
  let all = false;
  const kept = settings ? settingStashes(sql) : new Map();   // file-wide: a setting outlives the block that set it
  const unread = [];
  for (const scope of oneScope ? [sql] : plpgsqlScopes(sql)) {
    const r = anchoredPatchesIn(scope, kept, values);
    for (const n of r.names) names.add(n);
    for (const n of r.copied) copied.add(n);
    all = all || r.all;
    unread.push(...r.unread);
  }
  return { names, all, unread, copied };
}

/* ── A BODY KEPT IN A SETTING (the retry keep, 2026-12-03) ────────────────────────────────────────────────────────────
   1017, 1040, 1059, 1073, 1075 and 1079 (lane/bench-cut-guards, 2026-11-28) remember a body a LATER file restated, in §0b:
     perform set_config('hr.keep_1017', coalesce((select string_agg(pg_get_functiondef(p.oid), …) from pg_proc p
       where p.pronamespace = 'public'::regnamespace and p.proname in ('hr_farm_tend_plan', 'hr_farm_tend_view') and …), ''), false);
   and their last block puts it back: `execute current_setting('hr.keep_1017');`. A setting is the session's, not a PL/pgSQL
   variable, so it crosses blocks and is read file-wide. Before this the execute connected to no variable, so the file was
   read as a patcher of an unreadable target (`all`) and every literal its §0 loop pin names (hr_farm_lock, hr_rpc_gate,
   hr_intent_replay, …; 1040's self-check read of hr_put_client_state__ungated) was attributed: on the set/v0.2.144 reseed
   apply-order-honesty called the honest STAGED notes of 1017 and 1040 stale-staged. The put-back restates exactly the bodies
   the stash read names, so those, and only those, are its patch targets.
   Read narrowly, the loud direction everywhere else: the stash statement (the balanced set_config call) must read a body
   with pg_get_functiondef, and EVERY `proname` / `oid =` it mentions must be a positive literal shape (proname in ('a', …),
   proname = 'a', oid = 'public.a(…)'::regprocedure or to_regprocedure('public.a(…)')). `proname not in`, `like`, `<>`, a
   variable oid, or no name at all: the stash's target is null and its execute is `all`, as before. A setting no body read
   fills is no stash, so its execute stays `all` too. Returns key -> Set(name | null). */
export function settingStashes(sql) {
  const kept = new Map();
  for (const m of sql.matchAll(/\bset_config\s*\(\s*'([^']+)'\s*,/gi)) {
    const open = m.index + m[0].indexOf('(');
    let depth = 0, end = -1, quoted = false;
    for (let i = open; i < sql.length && end < 0; i += 1) {
      const ch = sql[i];
      if (ch === "'") quoted = !quoted;
      else if (quoted) continue;
      else if (ch === '(') depth += 1;
      else if (ch === ')') { depth -= 1; if (depth === 0) end = i; }
    }
    /* an `order by p.proname` orders the kept bodies, it selects none: not a mention to account for */
    const call = (end < 0 ? sql.slice(open) : sql.slice(open, end + 1))
      .replace(/\border\s+by\s+(?:[a-z_][a-z0-9_]*\.)?[a-z_][a-z0-9_]*(?:\s*::\s*[a-z_]+)*/gi, ' ');
    if (!/pg_get_functiondef\s*\(/i.test(call)) continue;     // a flag, a clear (set_config(k, '', false)): no body in it
    const names = new Set();
    let consumed = 0;
    const lit = (s) => { if (SIGLIT.test(s)) names.add(s.replace(/^public\./, '').replace(/\(.*$/s, '')); };
    for (const x of call.matchAll(/\bproname\s+in\s*\(([^)]*)\)/gi)) { consumed += 1; for (const q of x[1].matchAll(/'([a-z_][a-z0-9_]*)'/g)) names.add(q[1]); }
    for (const x of call.matchAll(/\bproname\s*=\s*'([a-z_][a-z0-9_]*)'/gi)) { consumed += 1; names.add(x[1]); }
    let oids = 0;
    for (const x of call.matchAll(/\boid\s*=\s*(?:'([^']+)'\s*::\s*regprocedure|to_regprocedure\(\s*'([^']+)'\s*\))/gi)) { oids += 1; lit(x[1] || x[2]); }
    for (const x of call.matchAll(/pg_get_functiondef\(\s*(?:'([^']+)'\s*::\s*regprocedure|to_regprocedure\(\s*'([^']+)'\s*\))/g)) lit(x[1] || x[2]);
    const exact = consumed === (call.match(/\bproname\b/gi) || []).length && oids === (call.match(/\boid\s*=/gi) || []).length;
    const into = kept.get(m[1]) || new Set();
    for (const n of (exact && names.size ? names : [null])) into.add(n);
    kept.set(m[1], into);
  }
  return kept;
}

/* ── A VALUES-DRIVEN SPLICE NAMES ITS TARGETS (2026-12-03, 1124-removed-by.sql) ─────────────────────────────────────────
   The staged splice idiom (1025, 1046, 1047, 1059, 1062, 1072, 1097, 1111, 1121, 1123, 1124, …):
     for v_r in select * from (values (1, 'public.hr_hunt_party_kick(integer,integer,uuid)', $a$…anchor…$a$, $b$…replacement…$b$),
                                      (2, 'public.hr_hunt_section_view(uuid,integer)', $a$…$a$, $b$…$b$)) t(n, fn, find, repl) order by n loop
       v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), ''); …; execute replace(v_def, v_r.find, v_r.repl);
   `v_r.fn` resolved to nothing, so the file read as a patcher of anything (`all`) and every literal it names was credited:
   1124's §0 existence check of hr_character_name (which its replacement text only CALLS) made 1124 that body's last toucher,
   and on the set reseed apply-order-honesty called its honest STAGED note stale-staged. The record is bound by the nearest
   `for <rec> in select * from (values …) [as] t(cols)` before the read, so `<rec>.<col>` is that column of every row: the
   splice's targets, and only those. Its cells are DATA (an anchor, a replacement body): a call, a literal or even an
   `execute` line inside them is text the splice writes, never a read or a patch of its own, so a fully literal list is
   blanked before the taint passes below read the block.
   Read narrowly, the loud direction everywhere else: the list must parse whole (quotes, dollar quotes, parens balanced, every
   row as wide as the alias's column list) and every cell of the column must be a 'public.name(args)' literal (another
   schema's literal is skipped, as the pin rules skip it). An expression cell, a missing column, an unparsed list, a loop
   over a query or an array: null, the read is unresolved and an execute of it is `all`, as before. */
const VALUES_HEAD = /\bfor\s+([a-z_][a-z0-9_]*)\s+in\s+select\s+\*\s+from\s*\(\s*values\b/gi;
const LITERAL_CELL = /^(?:'(?:[^']|'')*'|(\$[A-Za-z_]?[A-Za-z0-9_]*\$)[\s\S]*\1|-?\d+(?:\.\d+)?|null|true|false)(?:\s*::\s*[a-z_][a-z0-9_ ]*(?:\[\])?)?$/i;
/**
 * Every `for <rec> in select * from (values …) [as] t(cols)` loop in `sql` that parses whole.
 * @param {string} sql one scope
 * @returns {{rec:string, at:number, start:number, end:number, cols:string[], rows:string[][], literal:boolean}[]}
 *   `start`..`end` is the row list (after `values`, up to the `)` that closes it); `literal`: every cell is a literal.
 */
export function valuesLoops(sql) {
  const loops = [];
  for (const h of sql.matchAll(VALUES_HEAD)) {
    const start = h.index + h[0].length;
    const rows = [];
    let row = null, cell = '', depth = 0, end = -1;
    for (let i = start; i < sql.length && end < 0;) {
      const ch = sql[i];
      if (ch === "'") {
        let j = i + 1;
        while (j < sql.length && !(sql[j] === "'" && sql[j + 1] !== "'")) j += sql[j] === "'" ? 2 : 1;
        if (j >= sql.length) break;
        if (depth >= 1) cell += sql.slice(i, j + 1);
        i = j + 1; continue;
      }
      const tag = ch === '$' ? /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i, i + 64)) : null;
      if (tag) {
        const close = sql.indexOf(tag[0], i + tag[0].length);
        if (close < 0) break;
        if (depth >= 1) cell += sql.slice(i, close + tag[0].length);
        i = close + tag[0].length; continue;
      }
      if (ch === '(') { depth += 1; if (depth === 1) { row = []; cell = ''; i += 1; continue; } }
      else if (ch === ')') {
        depth -= 1;
        if (depth === 0) { row.push(cell.trim()); rows.push(row); row = null; cell = ''; i += 1; continue; }
        if (depth < 0) { end = i; break; }
      } else if (ch === ',' && depth === 1) { row.push(cell.trim()); cell = ''; i += 1; continue; }
      if (depth >= 1) cell += ch;
      i += 1;
    }
    if (end < 0 || !rows.length) continue;
    const alias = /^\)\s*(?:as\s+)?[a-z_][a-z0-9_]*\s*\(([^()]*)\)/i.exec(sql.slice(end));
    if (!alias) continue;
    const cols = alias[1].split(',').map((c) => c.trim().toLowerCase());
    if (rows.some((r) => r.length !== cols.length)) continue;
    loops.push({ rec: h[1].toLowerCase(), at: h.index, start, end, cols, rows, literal: rows.every((r) => r.every((c) => LITERAL_CELL.test(c))) });
  }
  /* `foreach <v> in array array['public.a(…)', …] loop` (2026-12-14-shared-farm.sql, 2026-10-22-closed-mode-ungated-rpcs.sql) binds
     <v> to each literal: one column named for the variable, read as `pg_get_functiondef(<v>::regprocedure)` (2026-12-04) */
  for (const h of sql.matchAll(/\bforeach\s+([a-z_][a-z0-9_]*)\s+in\s+array\s+array\s*\[/gi)) {
    const start = h.index + h[0].length;
    const cells = [];
    let cell = '', end = -1;
    for (let i = start; i < sql.length && end < 0; i += 1) {
      const ch = sql[i];
      if (ch === "'") {
        let j = i + 1;
        while (j < sql.length && !(sql[j] === "'" && sql[j + 1] !== "'")) j += sql[j] === "'" ? 2 : 1;
        cell += sql.slice(i, j + 1); i = j; continue;
      }
      if (ch === ']') { end = i; cells.push(cell.trim()); break; }
      if (ch === ',') { cells.push(cell.trim()); cell = ''; continue; }
      cell += ch;
    }
    if (end < 0 || !cells.length) continue;
    const v = h[1].toLowerCase();
    loops.push({ rec: v, at: h.index, start, end, cols: [v], rows: cells.map((c) => [c]), literal: cells.every((c) => LITERAL_CELL.test(c)) });
  }
  /* EVERY OTHER LOOP that binds a variable (`for a, b, c in …`, `for v in 1 .. n`, `foreach v in array c_list`, a query) is a
     binding this reader cannot read: an entry with no columns, so a read bound by it nearest is unresolved, never bound by an
     older loop of the same name (2027-04-19-key-under-lock.sql: a foreach of v_sig, then `for v_sig, v_fn, v_as in …` rebinds it) */
  for (const h of sql.matchAll(/\b(for|foreach)\s+([a-z_][a-z0-9_]*(?:\s*,\s*[a-z_][a-z0-9_]*)*)\s+in\b/gi)) {
    if (loops.some((l) => l.at === h.index)) continue;
    for (const v of h[2].split(',')) loops.push({ rec: v.trim().toLowerCase(), at: h.index, start: h.index, end: h.index, cols: null, rows: [], literal: false });
  }
  /* a loop written INSIDE another's cells (a replacement body that has its own VALUES loop) is that list's data, never a binding */
  return loops.filter((l) => !loops.some((o) => o !== l && l.at > o.start && l.at < o.end)).sort((a, b) => a.at - b.at);
}
/** The names `<rec>.<field>` takes in the VALUES loop that binds `rec` before `at`, or null when that is not a list of literal public signatures. */
export function valuesTargets(loops, rec, field, at) {
  const loop = loops.filter((l) => l.rec === rec && l.at < at).pop();
  const col = loop && loop.cols ? loop.cols.indexOf(field) : -1;
  if (col < 0) return null;
  const names = new Set();
  for (const r of loop.rows) {
    const lit = /^'((?:[^']|'')*)'$/.exec(r[col]);
    if (!lit) return null;
    if (SIGLIT.test(lit[1])) names.add(lit[1].replace(/^public\./, '').replace(/\(.*$/s, ''));
    else if (!/^(?!public\.)[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*\(/.test(lit[1])) return null;   // another schema's body: untracked, skipped
  }
  return names.size ? names : null;
}

/* A FILE THAT PINS AN hr_ops BODY AN EARLIER FILE INSTALLED, by name: hr_ops is not tracked here, so the pin guards the apply alone. */
const OPS_PINS = { '2841-slow-job-alarm.sql': 'alert_run' };   // §1 checks the hourly alert's body before it replaces it whole
/* A REGPROCEDURE CONSTANT (2392, 2980-hunt-again-worn-bar.sql): `c_fn constant regprocedure := 'public.x(integer)'::regprocedure`, read back
   as `pg_get_functiondef(c_fn)` or `where oid = c_fn`. */
const DEF_OF_VAR = /pg_get_functiondef\(\s*([a-z_][a-z0-9_]*)\s*\)/g;
/* ...or an oid looked up by a literal and never set again (`v_oid oid := to_regprocedure('public.x(integer)')`, 3390-work-time-while-working.sql). */
const regConsts = (sql, name) => [...sql.matchAll(new RegExp(`\\b${name}\\s+constant\\s+regprocedure\\s*:=\\s*'([^']+)'\\s*::\\s*regprocedure`, 'g')),
  ...((sql.match(new RegExp(`\\b${name}\\s*:=|\\binto\\s+(?:strict\\s+)?${name}\\b`, 'gi')) || []).length ? [] : sql.matchAll(new RegExp(`\\b${name}\\s+oid\\s*:=\\s*to_regprocedure\\(\\s*'([^']+)'\\s*\\)`, 'g')))].filter((m) => SIGLIT.test(m[1]));
/* anchoredPatches over ONE scope: a variable here is the same variable everywhere in `sql`; `kept` is the file's settings. */
function anchoredPatchesIn(raw, kept = new Map(), values = true) {
  /* A VALUES list of literals is data (above): its cells are blanked, newlines kept, so no taint pass reads them as code. */
  const loops = values ? valuesLoops(raw) : [];
  let sql = raw;
  for (const l of loops) if (l.literal) sql = sql.slice(0, l.start) + sql.slice(l.start, l.end).replace(/[^\n]/g, ' ') + sql.slice(l.end);
  /* The signatures a single statement reads back — the same four shapes the pin
     sweep below understands. `null` is a read whose signature is a loop or
     record expression (`r.sig::regprocedure`) that no static reading resolves,
     unless a VALUES loop binds the record (valuesTargets). */
  const sigNamesIn = (stmt, at) => {
    const out = new Set();
    const put = (s) => { if (SIGLIT.test(s)) out.add(s.replace(/^public\./, '').replace(/\(.*$/s, '')); };
    for (const m of stmt.matchAll(/pg_get_functiondef\(\s*'([^']+)'\s*::\s*regprocedure\s*\)/g)) put(m[1]);
    for (const m of stmt.matchAll(/pg_get_functiondef\(\s*to_regprocedure\(\s*'([^']+)'\s*\)/g)) put(m[1]);
    for (const m of stmt.matchAll(/pg_get_functiondef\(\s*oid\s*\)\s+from\s+pg_proc\s+where\s+proname\s*=\s*'([a-z_0-9]+)'/g)) out.add(m[1]);
    /* a regprocedure constant (`c_fn constant regprocedure := 'public.x(integer)'::regprocedure`), 2980-hunt-again-worn-bar.sql */
    for (const m of stmt.matchAll(DEF_OF_VAR)) for (const c of regConsts(sql, m[1])) put(c[1]);
    for (const m of stmt.matchAll(/pg_get_functiondef\(\s*([a-z_][a-z0-9_]*(?:\.[a-z_][a-z0-9_]*)?)\s*::\s*regprocedure\s*\)/g)) {
      const [base, field] = m[1].split('.');
      const bound = valuesTargets(loops, base, field || base, at);   // `rec.col` of a VALUES loop, or a foreach array's own variable
      if (bound) { for (const n of bound) out.add(n); continue; }
      let found = 0;
      for (const c of sql.matchAll(new RegExp(`\\b${base}\\s+constant\\s+text\\s*:=\\s*'([^']+)'`, 'g'))) { put(c[1]); found += 1; }
      if (!found) out.add(null);
    }
    return out;
  };

  /* EVERY ASSIGNMENT `lhs := rhs` of the scope. In a DECLARE section a line reads `name [constant] type [not null] := rhs`,
     so its target is the line's FIRST word: read as "the word before :=", `v_def text := replace(pg_get_functiondef(…))`
     assigned the body to a variable called `text` and its execute connected to nothing (1069, 1120, 1125; 2026-12-04). */
  const declEnd = /^\s*declare\b/i.test(sql) ? (/\bbegin\b/i.exec(sql) || { index: -1 }).index : -1;
  const assigns = [];
  for (const m of sql.matchAll(/:=/g)) {
    const from = sql.lastIndexOf(';', m.index) + 1;
    const head = sql.slice(from, m.index);
    const lhs = m.index < declEnd ? /^\s*(?:declare\s+)?([a-z_][a-z0-9_]*)/i.exec(head) : /([a-z_][a-z0-9_]*)\s*$/i.exec(head);
    const semi = sql.indexOf(';', m.index);
    if (lhs) assigns.push({ lhs: lhs[1], at: m.index, from, rhs: sql.slice(m.index + 2, semi < 0 ? sql.length : semi) });
  }

  // (1) SEED — the variables an installed definition lands in. A read that lands
  //     in no variable (a bare `select pg_get_functiondef(…);`) cannot be fed to
  //     an execute and is therefore never a patch.
  const taint = new Map();
  const add = (v, n) => taint.set(v, (taint.get(v) || new Set()).add(n));
  const mentions = (v, s) => new RegExp(`\\b${v}\\b`).test(s);
  for (const m of sql.matchAll(/pg_get_functiondef\s*\(/g)) {
    const from = sql.lastIndexOf(';', m.index) + 1;
    const to = sql.indexOf(';', m.index) < 0 ? sql.length : sql.indexOf(';', m.index);
    // the assignment target precedes the call; an `into` target follows it
    const asg = assigns.filter((a) => a.from === from && a.at < m.index).pop();
    const into = /\binto\s+(?:strict\s+)?([a-z_][a-z0-9_]*)/i.exec(sql.slice(m.index, to));
    const lhs = asg ? asg.lhs : (into ? into[1] : null);
    if (!lhs) continue;
    const names = sigNamesIn(sql.slice(from, to), m.index);
    for (const n of (names.size ? names : [null])) add(lhs, n);
  }
  /* …and a body kept in a setting (settingStashes) lands in a variable the same way: `v := current_setting('hr.keep_x')`. */
  const keptIn = (s) => [...s.matchAll(/current_setting\s*\(\s*'([^']+)'/gi)].filter((x) => kept.has(x[1])).map((x) => kept.get(x[1]));
  for (const a of assigns) for (const ns of keptIn(a.rhs)) for (const n of ns) add(a.lhs, n);

  // (2) PROPAGATE — `v_new := replace(v_src, anchor, repl)` carries the body on.
  for (let pass = 0; pass < 4; pass += 1) {
    for (const a of assigns) {
      for (const [v, ns] of [...taint]) {
        if (v !== a.lhs && mentions(v, a.rhs)) for (const n of ns) add(a.lhs, n);
      }
    }
  }

  // (3) EXECUTE — only now is a body actually reinstalled.
  const names = new Set();
  /* A BODY COPIED UNDER ANOTHER NAME (3266-sell-many-rares.sql): the splice list turns the header 'public.a(…' into 'public.b(…', so the execute
     installs b and a stays as it was. Only the pair of the body that was read counts, side by side as two whole literals. */
  const copies = new Map([...sql.matchAll(/'public\.([a-z_][a-z0-9_]*)\([^']*'\s*,\s*'public\.([a-z_][a-z0-9_]*)\([^']*'\s*\)/g)].filter((m) => m[1] !== m[2]).map((m) => [m[1], m[2]])), copied = new Set();
  let all = false;
  const unread = [];   // why `all`: each execute the reader cannot name, with its kind
  const said = (m, kind) => unread.push(`${kind}: execute ${m[1].replace(/\s+/g, ' ').trim().slice(0, 90)}`);
  /* A VARIABLE THAT ONLY EVER HOLDS LITERAL TEXT (`bag constant text := 'select …'`, `c_snap constant text := $q$…$q$`, adjacent or
     ||-joined literals) is executed as that text: a literal-headed execute by another name (1072, 1074, 2026-08-14, 2027-05-04).
     A literal create in it is `authored` already; nothing it runs was read from a body. */
  const LIT_ONLY = /^\s*(?:(?:'(?:[^']|'')*'|(\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$)[\s\S]*?\1)\s*(?:\|\|\s*)?)+$/;
  const literalVar = (v) => !taint.has(v) && assigns.some((a) => a.lhs.toLowerCase() === v)
    && assigns.filter((a) => a.lhs.toLowerCase() === v).every((a) => LIT_ONLY.test(a.rhs));
  for (const m of sql.matchAll(EXEC_STMT)) {
    if (EXEC_LITERAL_HEAD.test(m[1])) continue;
    const only = /^\s*([a-z_][a-z0-9_]*)\s*(?:\b(?:into|using)\b[\s\S]*)?$/i.exec(m[1]);
    if (only && literalVar(only[1].toLowerCase())) continue;
    let hit = 0;
    let open = false;
    for (const ns of keptIn(m[1])) {   // `execute current_setting('hr.keep_x')`: the stash's own targets
      hit += 1;
      for (const n of ns) { if (n === null) open = true; else names.add(n); }
    }
    for (const [v, ns] of taint) {
      if (!mentions(v, m[1])) continue;
      hit += 1;
      for (const n of ns) { if (n === null) open = true; else if (copies.has(n)) { names.add(copies.get(n)); copied.add(copies.get(n)); } else names.add(n); }
    }
    if (open) { all = true; said(m, 'a definition read it cannot name'); }
    if (!hit) { all = true; said(m, 'SQL no definition read it follows'); }
  }
  return { names, all, unread, copied };
}

/* ── NAMING IS NOT TOUCHING: THE CENSUS OF UNREAD PATCHERS (2026-12-04) ───────────────────────────────────────────────────
   Three staged files in two days were called stale-staged off bodies they only NAME (1017/1040 a keep put-back, 1124 a VALUES
   splice, 1129 an anchor ending on a comment line). Each time the reader could not name what an `execute` installs, read the
   file as a patch of anything (`all`) and credited every body the file mentions: an existence check, a pin, a call. So on the
   real chain `all` credits NOTHING by itself any more. A file is credited with a body only when it
     (1) creates it literally (`create … function` / `aggregate`), or
     (2) executes a definition read the reader resolves to it (a literal signature, a `constant`, a VALUES or foreach-array
         loop, a keep setting), or
     (3) is declared HERE with the bodies it patches, because its execute is one the reader cannot name.
   Any other file the reader reads as `all` stops the sweep (a harness error naming the file and the execute), so a new shape is
   met at authoring time, never as a false verdict at a reseed: teach anchoredPatches the shape, or declare it here with its
   targets and the reason. `patches: '*'` is the old reading, every body the file reads, for a patcher whose targets are
   computed at apply time; [] says its unread executes install no body. A declaration the reader no longer needs, or a
   target the file never reads, is red too. Synthetic sources (the selftest) keep the reader's raw verdict unless a census is
   planted, so the reader's own arms stay readable. */
export const UNREAD_PATCHERS = {
  '2026-09-08-hearthfind.sql': { patches: [],
    why: 'its one unread execute re-adds the player_ledger kind check (DDL on a table, built from the kinds); no body read flows into it' },
  '2026-09-12-hr-rejections-journal.sql': { patches: '*',
    why: 'splices the refusal journal into every gated wrapper whose __ungated twin exists, a set it reads from pg_proc at apply '
      + 'time (and seven c_targets by index): no static list names them, so every body it reads is credited' },
  '2026-09-23-m8-parties-s2-1-hunt-tables.sql': { patches: [],
    why: 'its unread execute is the self-check probe (insert/update/delete on party_hunt and party_tick_lease through format)' },
  '2027-04-19-key-under-lock.sql': { patches: [],
    why: 'its self-check installs RENAMED copies (hr__klu_scaled/_hearth/_stamina, then *_old) of three bodies to race them; '
      + 'the originals are not reinstalled' },
  '1628-settle-leaf-functions.sql': { patches: [],
    why: 'its self-check installs RENAMED temp copies (pg_temp.was_hr_*) of the bodies it replaces, to compare old and new; the '
      + 'new bodies are plain create or replace statements' },
  '1705-wanted-top-quantity.sql': { patches: ['hr_market_item', 'hr_market_wants'],
    why: 'one loop splices a list of lines into each body its own list names, read by a signature variable (f.sig)' },
  '1706-party-invite-cancel.sql': { patches: ['hr_hunt_party_view'],
    why: 'the same loop as 1705, over one body; hr_hunt_party_invite_cancel is a plain create or replace' },
  '1707-party-closed-while-waiting.sql': { patches: ['hr_party_invite_core', 'hr_party_seat_own', 'hr_hunt_party_leave'],
    why: 'the same loop as 1705, over three bodies' },
  '1716-plain-over-rare.sql': { patches: ['hr_apply', 'hr_hunt_equip'],
    why: 'the same loop as 1705, over two bodies (one equip line each, md5-pinned before and after)' },
  '1913-party-fall-together.sql': { patches: ['hr_hunt_instance_read', 'hr_hunt_party_view', 'hr_hunt_settle_session', 'hr_hunt_view'],
    why: 'the same loop as 1705, over four bodies (three md5-pinned before and after); its other functions are plain create or replace' },
  '2960-climb-gold-live.sql': { patches: ['hr_hunt_analyzer_of', 'hr_hunt_analyzer_basic'],
    why: 'a loop splices each body from its own row of anchored lines, md5 pinned before and after, so the reader sees `execute v_def` and no name' },
  '2961-signature-names.sql': { patches: ['hr_clan_boss_resolve'],
    why: 'one anchored line, held in constants and md5 pinned before and after, so the reader sees `execute replace(v_def, c_was, c_now)` and no name' },
  '2127-party-totals.sql': { patches: ['hr_hunt_analyzer_of', 'hr_hunt_view', 'hr_hunt_section_view'],
    why: 'the same loop as 1705, over three bodies (one line each, md5-pinned before and after)' },
  '2124-who-is-shown.sql': { patches: ['hr_block_set', 'hr_clan_invite', 'hr_clan_roster', 'hr_friend_remove', 'hr_friend_request', 'hr_ground_presence', 'hr_market_mine', 'hr_offer_send', 'hr_offer_view', 'hr_social_state', 'hr_town_view', 'hr_whisper_send', 'hr_whispers_recent', 'hr_whispers_with'],
    why: 'the same loop as 1705, over 14 bodies, md5-pinned before and after; its other functions are plain create or replace' },
  '2125-small-rules.sql': { patches: ['clan_leave', 'hr_hunt_change', 'hr_hunt_party_kick'],
    why: 'the same loop as 1705, over 3 bodies, md5-pinned before and after' },
  '2130-party-start-rules.sql': { patches: ['hr_boss_call', 'hr_boss_hall_enter', 'hr_carry_on_friend_stays', 'hr_hunt_open_session', 'hr_hunt_party_start'],
    why: 'the same loop as 1705, over 5 bodies, md5-pinned before and after; its other functions are plain create or replace' },
  '1911-party-hunt-risk.sql': { patches: ['hr_hunt_party_view', 'hr_party_invites_view'],
    why: 'the same loop as 1705, over two bodies; hr_party_hunt_risk is a plain create or replace' },
  '1912-party-told-before-bold.sql': { patches: ['hr_hunt_party_start', 'hr_world_boss_enter', 'hr_boss_call', 'hr_boss_hall_enter', 'hr_hunt_party_warn', 'hr_hunt_enter',
    'hr_carry_on', 'hr_carry_on_plan_of', 'hr_hunt_restart', 'hr_load', 'hr_boot'],
    why: 'the same loop as 1705, over eleven bodies; its four new functions are plain create or replace' },
  '1929-depth-limit.sql': { patches: ['hr_danger_freeze', 'hr_danger_prove', 'hr_danger_end_stamp', 'hr_danger_view', 'hr_hunt_instance_read', 'hr_hunt_report_ok', 'hr_hunt_report_add', 'hr_store_step'],
    why: 'the same loop as 1705, over the eight bodies its list names, each md5-pinned; its other functions are plain create or replace' },
  '2672-hearth-molds.sql': { patches: ['hr_hunt_instance_read', 'hr_hunt_apply_instance', 'hr_trait_pieces_view', 'hr_reroll_refusal', 'hr_market_pieces', 'hr_market_mine',
    'hr_piece_give', 'hr_piece_sell', 'hr_store_buyback', 'hr_world_notice_rare'],
    why: 'the same loop as 1705, over the bodies its edit list names, each md5-pinned before; its other functions are plain create or replace' },
  '3226-training-in-its-yard.sql': { patches: ['hr_town_doing', 'hr_town_held', 'hr_town_bodies_at', 'hr_town_note_move', 'hr_town_moves_settle', 'hr_town_view', 'hr_town_here', 'hr_town_move', 'hr_town_go'],
    why: 'the same loop as 1705, over the nine bodies its list names, each md5-pinned before' },
  '2835-carry-item-lock.sql': { patches: ['hr_carry_target'],
    why: 'the same loop as 1705, over one body, md5-pinned before' },
  '2836-signature-own-price.sql': { patches: ['hr_piece_sell', 'hr_trait_pieces_view', 'hr_market_piece_list'],
    why: 'the same loop as 1705, over three bodies, each md5-pinned before; its new functions are plain create or replace' },
  '2730-training-in-town.sql': { patches: ['hr_bank_move_many', 'hr_piece_store', 'hr_storage_chest_put', 'hr_imbue_apply', 'hr_loot_dispatch', 'hr_hunt_preset_save', 'hr_item_give',
    'hr_item_give_many', 'hr_store_buyback', 'hr_piece_wear', 'hr_chest_open', 'hr_hunt_preset_delete', 'hr_hunt_preset_apply',
    'hr_hunt_preset_project', 'hr_hero_rename_quote', 'hr_party_join_for', 'hr_party_join_bar', 'hr_party_invite_core', 'hr_party_seat_own',
    'hr_flame_stoke_set', 'hr_hearth_burn', 'hr_company_wear_apply', 'hr_companion_equip', 'hr_carry_over', 'hr_town_sinks_view',
    'hr_hunt_open_refusal', 'hr_setup_gear_follow', 'hr_flame_temper_settle', 'hr_hunt_enter_for', 'hr_town_show', 'hr_scroll_use'],
    why: 'the same loop as 1705, over 31 bodies, md5-pinned before and after; its other functions are plain create or replace' },
  '2950-rare-lock.sql': { patches: ['hr_piece_sell', 'hr_piece_give', 'hr_carry_piece_refusal', 'hr_reroll_refusal', 'hr_market_piece_list', 'hr_trait_pieces_view'],
    why: 'the same loop as 1705, over the six bodies its edit list names, each md5-pinned before; its two new functions are plain create or replace' },
  '3260-start-kept.sql': { patches: ['hr_hunt_party_start'],
    why: 'a loop splices one body, md5-pinned before, so the reader sees `execute v_def` and no name; its other functions are plain create or replace' },
  '3262-clan-level-of-hero.sql': { patches: ['hr_clan_roster'],
    why: 'one anchored line held in a variable, md5-pinned before, so the reader sees `execute replace(v_def, v_was, ...)` and no name' },
  '3263-friend-joins.sql': { patches: ['hr_party_invites_view'],
    why: 'two anchored lines held in a variable, md5-pinned before; hr_party_room_seats is a plain create or replace' },
  '3186-hearth-spare-bones.sql': { patches: ['hr_flame_stoke_set'],
    why: 'its splice takes the body by a regprocedure held in a variable (v_sig), which the reader cannot follow; the other bodies it writes are created literally' },
  '3110-offer-names.sql': { patches: ['hr_market_place', 'hr_offer_send', 'hr_offer_view', 'hr_market_mine'],
    why: 'splices the four bodies its own (sig, pre, post) list names, md5 pinned before and after' },
  '3111-request-budget.sql': { patches: ['hr_access_check'],
    why: 'splices the one body it pins by md5 before and after' },
  '3791-request-size.sql': { patches: ['hr_access_check'],
    why: 'splices the request-size door into the one body it pins by md5 before and after (execute v_def), like 3111' },
  '3792-request-length.sql': { patches: ['hr_access_check'],
    why: 'splices the no-length refusal into the one body it pins by md5 before and after (execute v_def), like 3111' },
  '3317-work-item-lock.sql': { patches: ['hr_trade_open_of'],
    why: 'the same loop as 1705, over one body, whose signature and md5 stand in its own list of edits (v_edits)' },
};

/**
 * Every function whose LIVE body this repo has an opinion about.
 * @param {Map<string,string>} [sources] filename -> SQL, for the selftest. Reading
 *        from disk by default keeps the production path honest; being able to
 *        inject lets the shape guard below be PROVEN without writing to a real
 *        migration file.
 * @param {Map<string,[string,string][]>} [patches] filename -> [[find, replace]] applied to the disk
 *        text (LF), each anchor exactly once — the --mutate plants, so the sweep reads the same
 *        mutated chain the replay builds.
 * @param {{oneScope?: boolean, noSettings?: boolean, noValues?: boolean, lineComments?: boolean, census?: object|null}} [plant]
 *        the selftest's planted readers: `oneScope` reads a file as ONE variable namespace, as the sweep did before 2026-11-19;
 *        `noSettings` ignores a body kept in a setting and `noValues` a VALUES loop's targets, as it did before 2026-12-03;
 *        `lineComments` reads comments line by line, as before 2026-12-04 (anchoredPatches, settingStashes, valuesLoops,
 *        sqlCode); `census` the UNREAD_PATCHERS to grade against (null: the raw verdict, `all` credits every body read;
 *        default: UNREAD_PATCHERS on the real chain, null for synthetic sources)
 * @returns {Promise<Map<string,{rules:Set<string>, files:Set<string>}>>} name -> provenance
 */
export async function sweep(sources, patches, plant = {}) {
  const files = sources
    ? [...sources.keys()].sort()
    : (await readdir(MIGDIR)).filter((f) => f.endsWith('.sql')).sort();
  const byName = new Map();
  /** @param {boolean} [touches] does this file RESTATE the body (see ATTRIBUTION
   *  above)? A read-only pin still TRACKS the name; it never claims the install. */
  const note = (name, rule, file, touches = true, build = true, key = '*', pos = Infinity) => {
    if (!byName.has(name)) byName.set(name, { rules: new Set(), files: new Set() });
    const e = byName.get(name);
    e.rules.add(rule);
    if (file && touches) e.files.add(file);
    // DELIBERATELY WIDER THAN `touches`: a `pin` file reads the body back, so at
    // that point in the apply order the body still EXISTS. Counting every pin as
    // a build keeps a name TRACKED past a drop it evidently survived, which is
    // the fail-closed direction — the drop decision may keep measuring a body
    // that is gone, never stop measuring one that is there.
    //
    // EXCEPT an OVER-COLLECTED literal (`build` false): a loop-driven reader
    // takes every signature literal in its file, and a file that DROPS a body
    // lists it there too ("these must be gone"). Such a literal proves only that
    // the file NAMES the body, not that the body exists — so it tracks the name
    // without counting as a build. The drop is still believed only as far as it
    // is MEASURED: a body either side still carries is reported (classifyLive /
    // classifyReplay, selftest cases drop_did_not_take_* / dropped_but_live_*).
    if (file && rule === 'pin' && build) addKeyed(builtIn, name, file, key, pos);
  };
  const restated = new Map();
  const aggregated = new Map();   // name -> Set(file) that creates it as an aggregate (attribution only)
  /* the census this sweep grades `all` against (UNREAD_PATCHERS): the real chain's by default, none for synthetic sources */
  const census = plant.census !== undefined ? plant.census : (sources ? null : UNREAD_PATCHERS);
  const unreadPatchers = [];
  const declaredIn = new Map();   // file -> the Set of bodies the census declares it patches
  const creditedIn = new Set();   // `${file}\0${name}`: a declared target the file really reads (so the credit landed)
  const shapeless = [];
  const ord = await applyOrder(sources);
  const builtIn = new Map();   // name -> Set(file) that CREATES or PATCHES it
  const dropsIn = new Map();   // name -> Set(file) that drops it
  const addTo = (map, n, f) => map.set(n, (map.get(n) || new Set()).add(f));
  /* name -> [{file, key}]: the signature-aware halves of the drop decision. */
  /* `pos`: the offset in its file, so a file that CREATES a body and later DROPS it (a self-check probe) retires it,
     while drop-then-create (the market_v2 idiom) keeps it. A read-only pin has no offset: Infinity, the fail-closed
     direction (it can keep a name tracked, never retire one). */
  const addKeyed = (map, n, f, key, pos = Infinity) => map.set(n, [...(map.get(n) || []), { file: f, key, pos }]);

  for (const f of files) {
    let raw = sources ? sources.get(f) : await readFile(join(MIGDIR, f), 'utf8');
    for (const [find, repl] of (patches && patches.get(f)) || []) {
      raw = raw.replace(/\r\n/g, '\n');
      if (raw.split(find).length !== 2) throw harness(`sweep(): patch anchor in ${f} must match exactly once`);
      raw = raw.replace(find, () => repl);
    }
    const sql = codeOnly(raw);

    // (chain) how many distinct migrations restate each body outright
    const authored = new Set();
    for (const m of sql.matchAll(/create\s+(?:or\s+replace\s+)?function\s+public\.([a-z_0-9]+)\s*\(/gi)) {
      authored.add(m[1]);
      const args = argsAt(sql, m.index + m[0].length - 1);
      addKeyed(builtIn, m[1], f, args ? argKey(args) : '*', m.index);
    }
    for (const n of authored) restated.set(n, (restated.get(n) || new Set()).add(f));
    /* (restate) a file that APPLIES authors the body production is believed to carry. A file
       outside the apply order (never applied) authors nothing on production, so it tracks nothing. */
    if (ord.has(f)) for (const n of authored) note(n, 'restate', f);

    /* (attribution) the two shapes that RESTATE a body — see ATTRIBUTION above.
       Everything the pin rules below derive is TRACKED; only a name this
       predicate accepts is ATTRIBUTED to this file in `touched_by`. */
    /* the attribution reader reads comments as a lexer does (sqlCode): a comment-looking line inside a string is the string's */
    const patched = anchoredPatches(plant.lineComments ? sql : sqlCode(raw),
      { oneScope: !!plant.oneScope, settings: !plant.noSettings, values: !plant.noValues });
    if (ord.has(f)) for (const n of patched.copied) note(n, 'restate', f);   // a body made from another's: this file creates it
    /* `create [or replace] aggregate public.<name>(` installs a body too (measured since 2026-11-21: hr_ledger_meta_fold, 1047).
       Attributed only: the tracking rules above stay as they were. Until 2026-12-03 1047 was credited only by the `all` its
       VALUES splice made, so reading that splice would have dropped the file that really creates the aggregate. */
    const aggregates = new Set([...sql.matchAll(/create\s+(?:or\s+replace\s+)?aggregate\s+public\.([a-z_0-9]+)\s*\(/gi)].map((m) => m[1]));
    for (const n of aggregates) aggregated.set(n, (aggregated.get(n) || new Set()).add(f));   // attributed after the sweep, below
    /* NAMING IS NOT TOUCHING (UNREAD_PATCHERS): on a graded sweep `all` credits only what the census declares */
    const declared = census ? census[f] : undefined;
    if (census && patched.all && !declared && ord.has(f)) {
      unreadPatchers.push(`${f}: the reader cannot name what it installs (${[...new Set(patched.unread)].join('; ')})`);
    }
    if (census && declared && !patched.all) unreadPatchers.push(`${f}: declared in UNREAD_PATCHERS, but the reader names every body it installs now: remove the declaration`);
    const credit = !census ? (patched.all ? '*' : null)
      : (declared && patched.all ? (declared.patches === '*' ? '*' : new Set(declared.patches)) : null);
    if (credit instanceof Set) declaredIn.set(f, credit);
    const restates = (n) => {
      const yes = authored.has(n) || patched.names.has(n) || credit === '*' || (credit instanceof Set && credit.has(n));
      if (yes && credit instanceof Set && credit.has(n)) creditedIn.add(`${f}\u0000${n}`);
      return yes;
    };

    // (drop) the one shape above — read BEFORE any early `continue`, since a
    // file may drop a function without ever reading a body back.
    let dropHits = 0;
    for (const m of sql.matchAll(DROP_STMT)) { addKeyed(dropsIn, m[1].toLowerCase(), f, m[2] ? argKey(m[2]) : '*', m.index); dropHits += 1; }
    dropHits += (sql.match(DROP_TEMP) || []).length;   // read, and deliberately not recorded (above)
    const dropMentions = (sql.match(DROP_ANY) || []).length;
    if (dropMentions !== dropHits) {
      shapeless.push(`${f}: ${dropMentions - dropHits} of ${dropMentions} "drop function" statement(s) `
        + 'in a shape sweep() cannot read (it reads only: drop function [if exists] '
        + '[public.]name[(args)] [cascade|restrict];)');
    }

    /* (pin, prosrc shape — 2026-09-06-companion-grant-hardening.sql) a migration
       that reads a body via `select prosrc from pg_proc where oid = <var>` with
       `<var> := to_regprocedure('public.name(args)')` pins that body exactly as
       a pg_get_functiondef reader does. Resolve the signature from the
       to_regprocedure literal in the same file. Checked BEFORE the
       pg_get_functiondef gate: such a file may mention pg_get_functiondef only
       inside a raise-message string, which codeOnly() keeps. */
    {
      /* r[5], the LITERAL form `where oid = 'public.name(args)'::regprocedure` (the §0 md5(prosrc) pin of
         2027-01-15-social-resolve-character-names.sql and 53 other files): until 2027-01-15 no alternative
         matched it, so those pins were not reads at all — not even a harness error. */
      const oidReads = [...sql.matchAll(/\bprosrc\b[\s\S]{0,240}?from\s+pg_proc(?:\s+[a-z]+)?\s+where\s+(?:[a-z]+\.)?oid\s*=\s*(to_regprocedure\(\s*'([^']+)'\s*\)|to_regprocedure\(\s*([a-z_][a-z0-9_]*(?:\.[a-z_][a-z0-9_]*)?)\s*\)|([a-z_][a-z0-9_]*(?:\.[a-z_][a-z0-9_]*)?)\s*::\s*regprocedure|'([^']+)'\s*::\s*regprocedure|[a-z_][a-z0-9_]*)/gi)];
      let prosrcHits = 0;
      let ownReads = 0;
      for (const r of oidReads) {
        if (r[5]) {
          /* AN OPS BODY'S OWN SELF-CHECK (1276-tick-alarms-see-hunts.sql): hr_ops is not a schema this file tracks, and a read of a body
             the SAME file wrote whole above it pins nobody else's. An hr_ops body the file did not write first is still refused, unless the
             file is named in OPS_PINS. */
          const own = /^hr_ops\.([a-z_][a-z0-9_]*)\(/.exec(r[5]);
          if (own && new RegExp(`create\\s+or\\s+replace\\s+function\\s+hr_ops\\.${own[1]}\\s*\\(`, 'i').test(sql.slice(0, r.index))) { ownReads += 1; continue; }
          if (own && OPS_PINS[f] === own[1]) { ownReads += 1; continue; }
          if (SIGLIT.test(r[5])) { const n = r[5].replace(/^public\./, '').replace(/\(.*$/s, ''); note(n, 'pin', f, restates(n), true, sigKey(r[5]), r.index); prosrcHits += 1; }
          else shapeless.push(`${f}: reads prosrc from pg_proc where oid = '${r[5]}'::regprocedure, not a public.name(args) signature`);
          continue;
        }
        if (r[3] || r[4]) {
          /* LOOP-DRIVEN (2026-10-22-hunt-sessions-delete-away.sql pins four bodies
             from a `values` table; 2026-10-22-closed-mode-ungated-rpcs.sql reads
             six from a `foreach` array): `oid = to_regprocedure(r.sig)` or
             `oid = f::regprocedure`. The loop variable cannot be resolved
             statically, so — exactly as the pg_get_functiondef loop rule below —
             every signature literal in the file is taken. Over-collection is the
             safe direction. */
          let loopHits = 0;
          const absent = absenceLiterals(sql);   // a literal the file asserts GONE is no target (absenceLiterals)
          for (const m of sql.matchAll(/'(public\.[a-z_][a-z0-9_]*\([^']*\))'/g)) {
            if (absent.has(m.index)) continue;
            if (SIGLIT.test(m[1])) { const n = m[1].replace(/^public\./, '').replace(/\(.*$/s, ''); note(n, 'pin', f, restates(n), false); loopHits += 1; }
          }
          prosrcHits += loopHits;
          continue;
        }
        if (r[2]) {
          // inline form: `where oid = to_regprocedure('public.name(args)')`
          if (SIGLIT.test(r[2])) { const n = r[2].replace(/^public\./, '').replace(/\(.*$/s, ''); note(n, 'pin', f, restates(n), true, sigKey(r[2]), r.index); prosrcHits += 1; }
          continue;
        }
        // variable form: resolve ONLY the literal that feeds the oid variable,
        // not every to_regprocedure in the file — those are §-gate existence checks.
        // The declare form is read too (3390-work-time-while-working.sql): `v_oid oid := to_regprocedure('public.name(args)')`.
        for (const m of sql.matchAll(new RegExp(`\\b${r[1]}(?:\\s+(?:constant\\s+)?oid)?\\s*:=\\s*to_regprocedure\\(\\s*'(public\\.[a-z_][a-z0-9_]*\\([^']*\\))'\\s*\\)`, 'g'))) {
          if (SIGLIT.test(m[1])) { const n = m[1].replace(/^public\./, '').replace(/\(.*$/s, ''); note(n, 'pin', f, restates(n), true, sigKey(m[1]), m.index); prosrcHits += 1; }
        }
        // …or a regprocedure constant (2980-hunt-again-worn-bar.sql): `c_fn constant regprocedure := 'public.name(args)'::regprocedure`
        for (const m of regConsts(sql, r[1])) { const n = m[1].replace(/^public\./, '').replace(/\(.*$/s, ''); note(n, 'pin', f, restates(n), true, sigKey(m[1]), m.index); prosrcHits += 1; }
        // …or a jsonb EDIT LIST (2672-hearth-molds.sql): `v := to_regprocedure('public.' || (e->>'f'))`, each body named in the list as 'f', 'name(args)'
        for (const m of sql.matchAll(new RegExp(`\\b${r[1]}\\s*:=\\s*to_regprocedure\\(\\s*'public\\.'\\s*\\|\\|\\s*\\(\\s*[a-z_][a-z0-9_]*\\s*->>\\s*'([a-z_]+)'\\s*\\)\\s*\\)`, 'g'))) {
          for (const e of sql.matchAll(new RegExp(`'${m[1]}'\\s*,\\s*'([a-z_][a-z0-9_]*\\([^']*\\))'`, 'g'))) {
            const n = e[1].replace(/\(.*$/s, ''); note(n, 'pin', f, restates(n), true, sigKey('public.' + e[1]), e.index); prosrcHits += 1;
          }
        }
      }
      if (oidReads.length > ownReads && !prosrcHits) shapeless.push(`${f}: reads prosrc from pg_proc by oid but no to_regprocedure assignment resolves the signature`);
      if (!sql.includes('pg_get_functiondef')) continue;
      // fall through: the file may ALSO carry pg_get_functiondef readers below;
      // the raise-string-only case is satisfied by the prosrc hits just noted.
      if (prosrcHits) {
        const hasRealReader =
          /pg_get_functiondef\(\s*'[^']+'\s*::\s*regprocedure\s*\)/.test(sql)
          || /pg_get_functiondef\(\s*to_regprocedure\(/.test(sql)
          || /pg_get_functiondef\(\s*oid\s*\)\s+from\s+pg_proc/.test(sql)
          || /pg_get_functiondef\(\s*[a-z_][a-z0-9_.]*\s*::\s*regprocedure\s*\)/.test(sql)
          || [...sql.matchAll(DEF_OF_VAR)].some((m) => regConsts(sql, m[1]).length);
        if (!hasRealReader) continue;
      }
    }
    if (!sql.includes('pg_get_functiondef')) continue;

    // (pin) the four shapes this repo actually uses to read a body back.
    let hits = 0;
    const sig = (s) => { const n = s.replace(/^public\./, '').replace(/\(.*$/s, ''); note(n, 'pin', f, restates(n), true, sigKey(s)); hits += 1; };
    for (const m of sql.matchAll(/pg_get_functiondef\(\s*'([^']+)'\s*::\s*regprocedure\s*\)/g)) sig(m[1]);
    for (const m of sql.matchAll(/pg_get_functiondef\(\s*to_regprocedure\(\s*'([^']+)'\s*\)/g)) sig(m[1]);
    for (const m of sql.matchAll(/pg_get_functiondef\(\s*oid\s*\)\s+from\s+pg_proc\s+where\s+proname\s*=\s*'([a-z_0-9]+)'/g)) {
      note(m[1], 'pin', f, restates(m[1])); hits += 1;
    }
    for (const m of sql.matchAll(DEF_OF_VAR)) for (const c of regConsts(sql, m[1])) sig(c[1]);
    // …and the indirect shape: pg_get_functiondef(<var>::regprocedure).
    const vars = new Set();
    for (const m of sql.matchAll(/pg_get_functiondef\(\s*([a-z_][a-z0-9_]*(?:\.[a-z_][a-z0-9_]*)?)\s*::\s*regprocedure\s*\)/g)) {
      vars.add(m[1]);
    }
    for (const v of vars) {
      const base = v.split('.')[0];
      let found = 0;
      for (const m of sql.matchAll(new RegExp(`\\b${base}\\s+constant\\s+text\\s*:=\\s*'([^']+)'`, 'g'))) {
        sig(m[1]); found += 1;
      }
      if (!found) {
        /* A LOOP-DRIVEN PATCHER (2026-09-03-intent-mismatch-class.sql patches
           twelve bodies from a `values` table). The loop variable cannot be
           resolved statically, so every signature literal in the file is taken.
           That DELIBERATELY OVER-COLLECTS — a file's precondition guards get
           swept in alongside its patch targets — and over-collection is the safe
           direction: an extra tracked body costs one baseline row, a missing one
           costs the whole point of the guard. A literal the file asserts GONE is the one exception (absenceLiterals). */
        const absent = absenceLiterals(sql);
        for (const m of sql.matchAll(/'(public\.[a-z_][a-z0-9_]*\([^']*\))'/g)) {
          if (absent.has(m.index)) continue;
          if (SIGLIT.test(m[1])) { const n = m[1].replace(/^public\./, '').replace(/\(.*$/s, ''); note(n, 'pin', f, restates(n), false); hits += 1; found += 1; }
        }
      }
      if (!found) shapeless.push(`${f}: pg_get_functiondef(${v}::regprocedure) — cannot resolve the signature`);
    }
    if (!hits) shapeless.push(`${f}: uses pg_get_functiondef and yielded NO signature`);
  }

  if (census) {
    for (const f of Object.keys(census)) if (!files.includes(f)) unreadPatchers.push(`${f}: declared in UNREAD_PATCHERS and no such migration: remove the declaration`);
    for (const [f, set] of declaredIn) {
      for (const n of set) if (!creditedIn.has(`${f}\u0000${n}`)) unreadPatchers.push(`${f}: declares it patches ${n}, a body the file never reads: correct the declaration`);
    }
  }
  if (unreadPatchers.length) {
    throw harness(
      'NAMING IS NOT TOUCHING: THE SWEEP CANNOT SAY WHAT A MIGRATION INSTALLS:\n  - '
      + `${unreadPatchers.join('\n  - ')}\n`
      + '  Crediting every body such a file names is what called three honest STAGED notes stale-staged (2026-12-03/04).\n'
      + '  Teach anchoredPatches() the shape, or declare the file in UNREAD_PATCHERS with the bodies it patches and why.');
  }

  if (shapeless.length) {
    throw harness(
      'THE SWEEP CANNOT READ A MIGRATION IT MUST READ:\n  - '
      + `${shapeless.join('\n  - ')}\n`
      + '  A patcher idiom the sweep does not understand would drop that function\n'
      + '  from the tracked set SILENTLY, which is the one failure mode this guard\n'
      + '  cannot afford. Teach sweep() the new shape; do not widen it to a match-all.');
  }

  for (const [n, fs_] of restated) if (fs_.size >= CHAIN_AT) for (const f of fs_) note(n, 'chain', f);
  for (const n of Object.keys(FLOOR)) note(n, 'floor', null);

  /* THE OTHER HALF OF ATTRIBUTION. `create or replace function public.<name>(`
     installs a body outright, so it is a touch whatever rule tracks that body —
     but until now the only path from `restated` into `touched_by` was the
     `chain` rule, which fires at THREE restatements. A body tracked by `pin` or
     `floor` and restated by one or two migrations therefore lost the files that
     actually install it: hr_tick_settle's evidence read
     2026-09-22-frame-push-channel.sql, which only ASSERTS on it, and not
     2026-09-21-world-tick-settle-fence.sql, which authors it. Narrowing the read
     side without widening this one would have replaced a false toucher with no
     toucher at all. Runs after FLOOR so floor-only names are included. */
  for (const [n, fs_] of restated) if (byName.has(n)) for (const f of fs_) byName.get(n).files.add(f);
  for (const [n, fs_] of aggregated) if (byName.has(n)) for (const f of fs_) byName.get(n).files.add(f);

  /* The drop decision, in APPLY order. `>=` on the build side means a file that
     drops and then re-creates a signature (the market_v2 idiom) counts as a
     BUILD, and a FLOOR name is not exempt: the program floor names bodies whose
     live state matters, and "it was deliberately deleted" is a live state. The
     entry stays in the map — dropped, not forgotten — so both sides keep
     measuring it. */
  for (const [n, drops] of dropsIn) {
    const e = byName.get(n);
    if (!e) continue;                       // nothing tracked this name anyway
    const at = (f) => (ord.has(f) ? ord.get(f) : -1);
    const builds = builtIn.get(n) || [];
    /* Every overload the chain builds must be dropped after its own last build.
       A '*' build (signature unread) builds every key; a '*' drop drops every key. */
    const keys = new Set(builds.filter((b) => b.key !== '*').map((b) => b.key));
    if (!keys.size) keys.add('*');
    const hits = (x, k) => x.key === '*' || k === '*' || x.key === k;
    let gone = true;
    let by = null;
    /* (apply position, offset in the file): the later of a build and a drop decides, inside one file too. */
    const later = (x, y) => (!y || at(x.file) > at(y.file) || (at(x.file) === at(y.file) && x.pos > y.pos) ? x : y);
    for (const k of keys) {
      const lastDrop = drops.filter((d) => hits(d, k) && at(d.file) >= 0).reduce((a, d) => later(d, a), null);
      const lastBuild = builds.filter((b) => hits(b, k) && at(b.file) >= 0).reduce((a, b) => later(b, a), null);
      // dropped only by a file that never applies, or re-created / re-patched after the drop
      if (!lastDrop || (lastBuild && later(lastBuild, lastDrop) === lastBuild)) { gone = false; break; }
      const f = lastDrop.file;
      if (!by || at(f) > at(by)) by = f;
    }
    if (gone) e.dropped = by;
  }
  return byName;
}

/** name -> the migration that dropped it, for the entries sweep() marked. */
export const droppedIn = (tracked) => new Map(
  [...tracked].filter(([, t]) => t.dropped).map(([n, t]) => [n, t.dropped]));
/** The names tracked by rule `restate` and nothing else (see classifyReplay). */
export const restateOnlyOf = (tracked) => new Set(
  [...tracked].filter(([, t]) => t.rules.size === 1 && t.rules.has('restate')).map(([n]) => n));

// ════════════════════════════════════════════════════════════════════════
// THE MEASUREMENT — one query shape, run on production AND on the replay
// ════════════════════════════════════════════════════════════════════════
// Read-only. EVERY public function or procedure no extension owns (rule
// `catalog`): no name filter, so a body no migration writes under its own name
// (a rename, schema.sql, format()) and a NEW OVERLOAD of a tracked function both
// come back as rows the baseline must account for. Until 2026-11-14 this was
// filtered by the swept names, which is how clan_feast_call__ungated drifted
// unmeasured. AGGREGATES ARE MEASURED TOO (2026-11-21, 1047-hourly-journal.sql's
// hr_ledger_meta_fold, the first one): pg_get_functiondef refuses an aggregate,
// so its "body" is its catalogue definition (DEF_SQL: sfunc, stype, initcond,
// finalfunc, kind) WITH its step function's own definition, so a changed initcond
// or a changed step body moves its hash. Until then the measurement read prokind
// f/p only, and --write could never baseline the aggregate the sweep derived: a
// permanent `untracked`. Window functions stay out (none, and none is written).
// The `__census__` row makes a truncated paste a harness error instead of a set
// of silent live-missing findings — schema-drift's partial_measurement lesson.
export const DEF_SQL = "(case when p.prokind = 'a' then (select 'AGGREGATE ' || p.oid::regprocedure::text"
  + " || ' SFUNC ' || ag.aggtransfn::regprocedure::text || ' STYPE ' || format_type(ag.aggtranstype, null)"
  + " || ' INITCOND ' || coalesce(ag.agginitval, '<none>') || ' FINALFUNC ' || coalesce(nullif(ag.aggfinalfn::oid, 0)::regprocedure::text, '<none>')"
  + " || ' KIND ' || ag.aggkind::text || ' STEP ' || pg_get_functiondef(ag.aggtransfn)"
  + ' from pg_aggregate ag where ag.aggfnoid = p.oid) else pg_get_functiondef(p.oid) end)';
export function bodyQuery() {
  const NORM = `regexp_replace(${DEF_SQL}, '[[:space:]]+', ' ', 'g')`;
  // chr(226)/chr(195)/chr(194) are the lead characters of double-encoded UTF-8 as
  // stored. Written with chr() rather than as literals so this probe cannot be
  // broken by the encoding fault it exists to find, and backslash-free because
  // the two runtimes disagree about backslash classes.
  const MOJI = '(position(chr(226) in p.prosrc) > 0 or position(chr(195) in p.prosrc) > 0'
             + ' or position(chr(194) in p.prosrc) > 0)';
  return `-- READ-ONLY. Generated by: node tests/live-hash-drift.mjs --live-sql
-- Run against production, then: node tests/live-hash-drift.mjs --live-compare <result.json>
-- Every public function BODY no extension owns, normalised exactly as the
-- migrations' own hash pins normalise it: md5(regexp_replace(def, '[[:space:]]+', ' ', 'g')).
with f as (
  select p.proname::text||'('||pg_get_function_identity_arguments(p.oid)||')' as sig,
         md5(${NORM}) as body_md5,
         length(${NORM})::int as norm_len,
         ${MOJI} as mojibake
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind in ('f', 'p', 'a')
     and not exists (select 1 from pg_depend d
                      where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e'))
select '__census__'::text as sig, md5(coalesce(string_agg(sig, chr(10) order by sig), '')) as body_md5,
       count(*)::int as norm_len, false as mojibake
  from f
union all
select sig, body_md5, norm_len, mojibake from f
order by 1;`;
}

/** The same measurement, taken against a full PGlite replay of the repo chain. */
async function measureReplay(patches) {
  const t0 = Date.now();
  /* WHOLE chain on purpose: the measurement is the CHAIN-END body set vs the live baseline. */
  const { db } = await bootReplay(patches
    ? { patches, fullChain: 'the measurement is the CHAIN-END body set, compared to the live baseline' }
    : undefined);
  const rows = (await db.query(bodyQuery())).rows;
  await db.close?.();
  return { rows, ms: Date.now() - t0 };
}

// ════════════════════════════════════════════════════════════════════════
// THE CLASSIFIER — pure, so the selftest can plant defects without a database
// ════════════════════════════════════════════════════════════════════════
const asMap = (rows) => {
  const m = new Map();
  for (const r of rows) if (r.sig !== '__census__') m.set(r.sig, r);
  return m;
};

/** Census check. Throws a HARNESS error on a partial/garbled measurement. */
function censusOk(rows, where) {
  const c = rows.find((r) => r.sig === '__census__');
  if (!c) {
    throw harness(`the ${where} result carries no __census__ row. Re-run the FULL query from\n`
      + '  node tests/live-hash-drift.mjs --live-sql — a truncated paste must not be\n'
      + '  graded, because every missing function would read as "absent on production".');
  }
  const n = rows.length - 1;
  if (Number(c.norm_len) !== n) {
    throw harness(`the ${where} result is PARTIAL: the census counted ${c.norm_len} tracked\n`
      + `  function(s) and only ${n} row(s) came back. Silence about a function must never\n`
      + '  read as agreement. Paste the whole result.');
  }
}

/**
 * Production rows vs the baseline. No IO, no exit.
 * @returns {{findings:{key:string,detail:string}[], checked:number}}
 */
export function classifyLive(prodRows, base, dropped = new Map()) {
  const findings = [];
  const say = (key, detail) => findings.push({ key, detail });
  const prod = asMap(prodRows);
  /* A DROPPED name has no baseline entry, so without this it would stop being
     "ours to police" and production could keep a deleted privileged body
     forever, unwatched. A dropped name is still tracked for the live-extra arm
     below — that is the whole point of measuring it after the drop. */
  const tracked = new Set([...base.functions.map((e) => e.name), ...dropped.keys()]);

  for (const e of base.functions) {
    const p = prod.get(e.sig);
    if (!e.live) {
      // The baseline records this body as NOT on production.
      if (p) {
        say(`live-unexpected ${e.sig}`,
          `the baseline records this as ABSENT on production (${e.why || 'no reason recorded'}) `
          + `and production HAS it, md5 ${p.body_md5}. A migration the repo believes is STAGED `
          + 'has been APPLIED. This is the exact failure of 2026-08-30. Re-measure and update '
          + 'the baseline, and check what else that migration moved.');
      }
      continue;
    }
    if (!p) {
      say(`live-missing ${e.sig}`,
        `the baseline expects md5 ${e.live.md5} on production and production has no such `
        + 'function. Either it was dropped, or its signature moved (which is a PostgREST '
        + 'resolution change, i.e. a player-facing outage).');
      continue;
    }
    if (p.body_md5 !== e.live.md5) {
      say(`live ${e.sig}`,
        `production is md5 ${p.body_md5} (normalised length ${p.norm_len}); the baseline `
        + `records ${e.live.md5} (${e.live.norm_len}), measured ${e.live.measured}. The `
        + 'deployed body is not the one this repo believes is deployed. Diff it before '
        + 'applying anything that restates or patches it.');
    }
    const ackMoji = e.live.mojibake === true;
    if (p.mojibake === true && !ackMoji) {
      say(`encoding ${e.sig}`,
        'the production body carries double-encoded UTF-8. Comments only is cosmetic; the '
        + 'same apply path applied to a string literal is a behaviour change. Find the apply '
        + 'that did it before it happens to a literal.');
    }
    if (ackMoji && p.mojibake !== true) {
      say(`encoding-resolved ${e.sig}`,
        'the baseline acknowledges double-encoded UTF-8 here and production no longer has '
        + 'it. Remove the acknowledgement — an ack list that rots in this direction stops '
        + 'being evidence of anything.');
    }
  }

  const known = new Set(base.functions.map((e) => e.sig));
  for (const [sig, r] of prod) {
    if (known.has(sig)) continue;
    const name = sig.split('(')[0];
    /* Every public body is ours to police (rule `catalog`): the measurement no longer filters by name, so a
       name nobody has ever recorded is a body production runs and a rebuild would not have. */
    if (!tracked.has(name)) {
      say(`live-unknown ${sig}`,
        `production carries this public function (md5 ${r.body_md5}) and the baseline has never recorded `
        + 'a body under its name, nor does the repo chain drop it: applied by hand, by a migration this repo '
        + 'does not hold, or by one whose apply was never re-measured. If no migration builds it, a rebuild '
        + 'from the repo would not have it. Put it in a migration and re-measure with --live --write, or drop it.');
      continue;
    }
    if (dropped.has(name)) {
      say(`live-extra ${sig}`,
        `the repo chain DROPS this function (${dropped.get(name)}) and production still carries `
        + `it, md5 ${r.body_md5}. Either the drop was never applied or something re-created it; `
        + 'a body the repo believes is deleted is a body nobody is watching. Apply the drop, or '
        + 'restore the create and re-baseline.');
      continue;
    }
    say(`live-extra ${sig}`,
      `production carries this signature under the tracked name "${name}" and the baseline `
      + `does not list it (md5 ${r.body_md5}). Every hash pin in this repo names an EXACT `
      + 'signature, so an overload is invisible to all of them while being a candidate for '
      + 'PostgREST resolution. Explain it and baseline it, or drop it.');
  }

  return { findings, checked: base.functions.length };
}

/** The repo replay vs the baseline. Credential-free; this is the CI half. */
export function classifyReplay(replayRows, base, derivedNames, dropped = new Map(), restateOnly = new Set()) {
  const findings = [];
  const say = (key, detail) => findings.push({ key, detail });
  const rep = asMap(replayRows);
  const byName = new Set(base.functions.map((e) => e.name));
  const builtInReplay = new Set([...rep.keys()].map((s) => s.split('(')[0]));

  for (const n of derivedNames) {
    if (byName.has(n)) continue;
    /* Rule `restate` ALONE claims "production carries what the chain builds"; a body the chain END does not
       build (a self-check probe created inside a block that rolls back: 2026-09-22-frame-push-channel.sql
       hr922_probe_emit) is no such claim. Every other rule's name, and a restated body the replay does
       build, stays loud. */
    if (restateOnly.has(n) && !builtInReplay.has(n)) continue;
    /* Deliberately dropped, and the replay agrees it is gone: no entry is the
       CORRECT state. But the drop is believed only as far as it is measured —
       if the chain still builds a body under this name, the drop did not take
       (a later file re-creates it, or it was dropped at a different arity) and
       the function goes straight back to being untracked. */
    if (dropped.has(n)) {
      if (!builtInReplay.has(n)) continue;
      say(`untracked ${n}`,
        `${dropped.get(n)} drops this function and the repo chain STILL BUILDS it. A drop that `
        + 'does not take is worse than no drop: the sweep stops watching the body and the body '
        + 'is still there. Fix the drop (arity? a later file re-creating it?) or delete it.');
      continue;
    }
    say(`untracked ${n}`,
      'the sweep derives this function as authored by a migration in the apply order, hash-pinned '
      + 'or programmatically patched, and the baseline has no entry for it. A tracked body with '
      + 'no recorded belief is a body nobody is watching. Re-seed with --write.');
  }

  /* (catalog) the chain END builds it, whatever made it: a body the text rules cannot name (an A9 rename, a
     schema.sql body, a format()-built create) is still a body a rebuild ships. The 2026-11-14 restore drill found
     clan_feast_call__ungated drifted here, measured by nobody. */
  const derivedSet = new Set(derivedNames);
  for (const n of [...builtInReplay].sort()) {
    if (byName.has(n) || derivedSet.has(n)) continue;
    say(`untracked ${n}`,
      'the replayed chain END builds this public function, no migration writes it under this name (a rename, '
      + 'supabase/schema.sql, a format()-built create: rule `catalog`) and the baseline has no entry for it. A '
      + 'body a rebuild ships with no recorded belief is a body nobody is watching. Re-seed with --write.');
  }

  for (const e of base.functions) {
    const r = rep.get(e.sig);
    if (!r) {
      say(`replay-missing ${e.sig}`,
        'the repo chain no longer builds this function at this signature. Either a migration '
        + 'stopped creating it or its arguments moved — and production still has it.');
      continue;
    }
    /* `replay: null` is a production-only body --write recorded (the catalog measures live bodies too). */
    const was = e.replay || { md5: 'nothing', norm_len: 0 };
    if (r.body_md5 !== was.md5) {
      say(`replay ${e.sig}`,
        `the repo chain now rebuilds to md5 ${r.body_md5} (normalised length ${r.norm_len}); `
        + `the baseline records ${was.md5} (${was.norm_len}). A migration FILE `
        + 'changed. If that change was applied to production, re-measure with --live --write '
        + 'so the baseline records the deploy. If it was NOT applied, the repo and the '
        + 'database have just diverged and someone has to decide which is right.');
    }
    /* `!e.why` is not enough, and that gap was real: --write fills a NEW
       divergence with a `REVIEW <date>: …` placeholder so the operator sees it,
       and a placeholder is a non-empty string. Left at that, re-baselining would
       have turned every fresh divergence green while explaining nothing — the
       guard writing its own alibi. A placeholder is treated as no reason. */
    const placeholder = typeof e.why === 'string' && /^REVIEW\b/.test(e.why);
    if (e.live && e.live.md5 !== was.md5 && (!e.why || placeholder)) {
      say(`unexplained ${e.sig}`,
        `live and replay hashes disagree and the entry ${placeholder
          ? 'still carries the --write REVIEW placeholder' : 'records no reason'}. An unexplained `
        + 'divergence is the state this guard exists to end. Run  node tests/live-hash-drift.mjs '
        + `--codediff ${e.name}  and write what it measured into \`why\`.`);
    }
  }

  const known = new Set(base.functions.map((e) => e.sig));
  for (const [sig] of rep) {
    if (known.has(sig)) continue;
    const name = sig.split('(')[0];
    if (!byName.has(name)) continue;
    say(`replay-extra ${sig}`,
      `the repo chain builds this signature under the tracked name "${name}" and the baseline `
      + 'does not list it. A new overload of a hash-pinned function is a resolution hazard '
      + 'even before it reaches production.');
  }

  return { findings };
}

// ════════════════════════════════════════════════════════════════════════
// THE LIVE FETCH (direct mode) — READ-ONLY, and never in CI
// ════════════════════════════════════════════════════════════════════════
// The repository is PUBLIC and CI runs npm lifecycle scripts; a database
// credential has no business in that job. This path is an operator ritual.
// The token goes in a curl --config file rather than argv, so it is not in the
// process table. curl, not fetch/urllib: the API's edge 403s unfamiliar TLS/UA
// signatures, and a 403 that looks like an auth failure wastes an incident.
async function fetchLive(sql) {
  let tok;
  try { tok = (await readFile(join(homedir(), '.supabase-token'), 'utf8')).trim(); }
  catch {
    throw harness('no Supabase token at ~/.supabase-token, so the live half cannot run.\n'
      + '  Use the two-step path instead — it needs no credential in this process:\n'
      + '    node tests/live-hash-drift.mjs --live-sql   > q.sql   (run it read-only)\n'
      + '    node tests/live-hash-drift.mjs --live-compare result.json');
  }
  /* THE READ-ONLY LOCK. This function holds a credential that can write to the
     database that is about to be the only copy of every player's progression, so
     "we only ever pass it a select" is not good enough — it is asserted here,
     against the actual text, on the way out. Comment lines are stripped first so
     prose cannot trip it and, more importantly, cannot HIDE a keyword after a
     `--` that the server would still not see (the query is one statement). */
  const bare = sql.split('\n').filter((l) => !/^\s*--/.test(l)).join('\n').trim();
  if (!/^(with|select)\b/i.test(bare)) {
    throw harness('refusing to send a statement that does not begin with SELECT or WITH');
  }
  const banned = bare.match(/\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|call|do|copy|vacuum|refresh|set|reset|comment|reindex|cluster|lock|listen|notify)\b/i);
  if (banned) {
    throw harness(`refusing to send a statement containing "${banned[1]}" — this path is READ-ONLY`);
  }
  const cfg = join(tmpdir(), `hr-lhd-${randomUUID()}.conf`);
  const body = join(tmpdir(), `hr-lhd-${randomUUID()}.json`);
  try {
    await writeFile(body, JSON.stringify({ query: sql }));
    await writeFile(cfg,
      `url = "https://api.supabase.com/v1/projects/${PROJECT}/database/query"\n`
      + 'request = "POST"\n'
      + `header = "Authorization: Bearer ${tok}"\n`
      + 'header = "Content-Type: application/json"\n'
      + `data-binary = "@${body.replace(/\\/g, '/')}"\n`
      + 'silent\n');
    const out = execFileSync('curl', ['-K', cfg, '-w', '\n%{http_code}'],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const cut = out.lastIndexOf('\n');
    const code = out.slice(cut + 1).trim();
    if (code !== '200' && code !== '201') {
      throw harness(`the Management API answered HTTP ${code}: ${out.slice(0, 400)}`);
    }
    return JSON.parse(out.slice(0, cut));
  } catch (e) {
    if (e.harness) throw e;
    throw harness(`the live query failed: ${String(e.message || e).split('\n')[0]}`);
  } finally {
    await unlink(cfg).catch(() => {});
    await unlink(body).catch(() => {});
  }
}

// ── --codediff: IS A DIVERGENCE ONLY COMMENTS? ─────────────────────────────
// The hash is deliberately whitespace- and comment-sensitive, which means a
// divergence is a real text difference and says nothing on its own about
// BEHAVIOUR. Answering "is this cosmetic?" by hand is how a divergence ends up
// with a `why` somebody guessed. This makes it one command: fetch the live body,
// rebuild the repo's, strip SQL comments from both (dollar-quote and
// single-quote aware, so a `--` inside a literal is not mistaken for one), and
// say whether the executable text is identical.
export function stripSqlComments(src) {
  const out = [];
  for (const raw of src.replace(/\r\n/g, '\n').split('\n')) {
    let s = raw; let inStr = false; let dq = null; let cut = -1;
    for (let i = 0; i < s.length; i += 1) {
      if (dq) { if (s.startsWith(dq, i)) { i += dq.length - 1; dq = null; } continue; }
      if (inStr) { if (s[i] === "'") inStr = false; continue; }
      if (s[i] === "'") { inStr = true; continue; }
      const m = /^\$[a-zA-Z_0-9]*\$/.exec(s.slice(i));
      if (m) { dq = m[0]; i += m[0].length - 1; continue; }
      if (s[i] === '-' && s[i + 1] === '-') { cut = i; break; }
    }
    if (cut >= 0) s = s.slice(0, cut);
    out.push(s);
  }
  return out.join('\n').replace(/[ \t\r\n\v\f]+/g, ' ').trim();
}

const defQuery = (names) => 'select p.proname::text||\'(\'||pg_get_function_identity_arguments(p.oid)||\')\' as sig,'
  + ` ${DEF_SQL} as def from pg_proc p join pg_namespace n on n.oid = p.pronamespace`
  + ` where n.nspname = 'public' and p.prokind in ('f', 'a') and p.proname = any(array[${
    [...names].sort().map((n) => `'${n}'`).join(',')}]) order by 1`;

async function codeDiff(only) {
  const base = await loadBaseline();
  const want = base.functions.filter((e) => e.live && !e.agree)
    .filter((e) => !only || e.name === only || e.sig === only);
  if (!want.length) throw harness(only ? `no divergent baseline entry named "${only}"` : 'no divergent entries to check');
  const names = want.map((e) => e.name);
  const live = new Map((await fetchLive(defQuery(names))).map((r) => [r.sig, r.def]));
  const { db } = await bootReplay();
  const rep = new Map((await db.query(defQuery(names))).rows.map((r) => [r.sig, r.def]));
  await db.close?.();

  let real = 0;
  for (const e of want) {
    const L = live.get(e.sig); const R = rep.get(e.sig);
    if (L === undefined || R === undefined) { console.error(`  ?  ${e.sig} — absent on ${L === undefined ? 'production' : 'the replay'}`); real += 1; continue; }
    const lc = stripSqlComments(L); const rc = stripSqlComments(R);
    if (lc === rc) {
      console.log(`  CODE-IDENTICAL  ${e.name.padEnd(30)} ${lc.length} code chars; the whole `
        + `${Math.abs(e.live.norm_len - e.replay.norm_len)}-char delta is comments/whitespace`);
    } else {
      real += 1;
      let i = 0; while (i < lc.length && lc[i] === rc[i]) i += 1;
      console.error(`  CODE DIFFERS >> ${e.name}  live ${lc.length} vs replay ${rc.length} code chars`);
      console.error(`     first divergence at char ${i}:\n       live   …${lc.slice(Math.max(0, i - 60), i + 90)}`);
      console.error(`       replay …${rc.slice(Math.max(0, i - 60), i + 90)}`);
    }
  }
  if (real) {
    console.error(`\n${real} divergence(s) are NOT cosmetic: production is running different code`);
    console.error('from the repo. That is an incident, not a documentation gap.');
    process.exit(1);
  }
  console.log(`\nall ${want.length} recorded divergence(s) are comments/whitespace only — production`);
  console.log('runs the same executable text the repo rebuilds.');
}

const readRows = (raw) => {
  const rows = Array.isArray(raw) ? raw : (raw && (raw.result || raw.rows || raw.data));
  if (!Array.isArray(rows)) throw harness('the live result is not an array of rows');
  return rows.map((r) => ({ ...r, norm_len: Number(r.norm_len), mojibake: r.mojibake === true || r.mojibake === 'true' }));
};

const loadBaseline = async () => {
  try { return JSON.parse(await readFile(BASELINE, 'utf8')); }
  catch { throw harness(`no baseline at ${BASELINE}. Seed it with --live --write.`); }
};

// ════════════════════════════════════════════════════════════════════════
// THE SELFTEST — every planted defect must be caught BY A NAMED ASSERTION
// ════════════════════════════════════════════════════════════════════════
// `expect` is the point, not decoration. Several of these defects trip more than
// one arm, and a guard that reports the wrong finding for the right defect is one
// refactor from reporting nothing. The convention is stated at
// tests/bounty-drift.mjs:52-56; tests/renown-kill-faucet.mjs did NOT follow it
// and graded any throw as a catch, which is how a syntax-only non-defect read as
// "CAUGHT". Needs no credentials: production is SYNTHESIZED from the baseline,
// so the clean case must produce ZERO findings before any defect means anything.
function synth(base, side) {
  const rows = base.functions
    .filter((e) => (side === 'live' ? e.live : e.replay))
    .map((e) => ({
      sig: e.sig,
      body_md5: side === 'live' ? e.live.md5 : e.replay.md5,
      norm_len: side === 'live' ? e.live.norm_len : e.replay.norm_len,
      mojibake: side === 'live' ? e.live.mojibake === true : false,
    }));
  return [{ sig: '__census__', body_md5: 'x', norm_len: rows.length, mojibake: false }, ...rows];
}

const clone = (o) => JSON.parse(JSON.stringify(o));

function selftestCases(base) {
  const liveRows = synth(base, 'live');
  const repRows = synth(base, 'replay');
  const names = new Set(base.functions.map((e) => e.name));
  // Pick real entries so every message names a function that actually exists.
  const pinned = base.functions.find((e) => e.name === 'hr_credit_kills__ungated') || base.functions[0];
  const present = base.functions.find((e) => e.live) || base.functions[0];
  const moji = base.functions.find((e) => e.live && e.live.mojibake === true);

  const cases = {
    live_body_mutated: {
      what: 'a production body is not the one the repo believes is deployed — a hand-patch, a '
          + 'hotfix, or a migration applied from a different revision',
      side: 'live',
      expect: `live ${pinned.sig}`,
      rows: () => liveRows.map((r) => (r.sig === pinned.sig ? { ...r, body_md5: '0'.repeat(32) } : r)),
    },
    live_function_dropped: {
      what: 'a tracked function is GONE from production while the baseline still expects it — '
          + 'a drop, or a signature change, which is a PostgREST resolution outage',
      side: 'live',
      expect: `live-missing ${present.sig}`,
      rows: () => {
        const kept = liveRows.filter((r) => r.sig !== present.sig);
        return kept.map((r) => (r.sig === '__census__' ? { ...r, norm_len: kept.length - 1 } : r));
      },
    },
    overload_on_prod: {
      what: 'production carries an OVERLOAD of a hash-pinned function. Every pin in this repo '
          + 'names an exact signature, so all of them are blind to it — and PostgREST may '
          + 'resolve to it',
      side: 'live',
      expect: `live-extra ${pinned.name}(p_slot integer, p_target text, p_claimed bigint, p_idem text, p_extra text)`,
      rows: () => {
        const extra = {
          sig: `${pinned.name}(p_slot integer, p_target text, p_claimed bigint, p_idem text, p_extra text)`,
          body_md5: 'a'.repeat(32), norm_len: 99, mojibake: false,
        };
        const out = [...liveRows, extra];
        return out.map((r) => (r.sig === '__census__' ? { ...r, norm_len: out.length - 1 } : r));
      },
    },
    new_mojibake: {
      what: 'a production body newly carries double-encoded UTF-8 — the apply path that '
          + 'mangled hr_put_client_state__ungated has struck again, and next time it may hit '
          + 'a string literal rather than a comment',
      side: 'live',
      expect: `encoding ${present.sig}`,
      rows: () => liveRows.map((r) => (r.sig === present.sig ? { ...r, mojibake: true } : r)),
    },
    partial_paste: {
      what: 'the operator pasted back a truncated result. Silence about a function must be a '
          + 'HARNESS error, never a set of quiet live-missing findings',
      side: 'live',
      harnessExpected: true,
      expect: 'PARTIAL',
      rows: () => liveRows.slice(0, Math.max(2, liveRows.length - 3)),
    },
    replay_body_changed: {
      what: 'a migration FILE was edited after it was applied, so the repo no longer rebuilds '
          + 'to the body it records — the credential-free half of the same failure',
      side: 'replay',
      expect: `replay ${pinned.sig}`,
      rows: () => repRows.map((r) => (r.sig === pinned.sig ? { ...r, body_md5: '0'.repeat(32) } : r)),
    },
    baseline_entry_deleted: {
      what: 'a tracked function is quietly deleted from the baseline — the way a red guard gets '
          + 'made green. The sweep re-derives it and the deletion goes red',
      side: 'replay',
      expect: `untracked ${pinned.name}`,
      base: () => {
        const b = clone(base);
        b.functions = b.functions.filter((e) => e.name !== pinned.name);
        return b;
      },
      rows: () => repRows,
      names: () => names,
    },
  };

  /* ⚠ THE NEXT TWO CASES FABRICATE THE STATE THEY NEED INSTEAD OF LOOKING FOR IT.
     The first draft wrote `if (staged) cases.staged_migration_applied = …`, and
     since today's baseline records nothing as absent-on-production that case
     SILENTLY DID NOT RUN — leaving the one arm this whole file was built for
     (a staged migration that turned out to be applied) with no proof at all,
     while the selftest printed a clean "all N caught". A case that only exists
     when the database happens to be in the right shape is not a case. */
  const STAGED = {
    sig: 'hr_selftest_staged_verb(p_slot integer)',
    name: 'hr_selftest_staged_verb',
    tracked_by: ['pin'],
    touched_by: [],
    live: null,
    replay: { md5: 'b'.repeat(32), norm_len: 64, source: 'computed-from-replay' },
    agree: false,
    why: 'created by a migration the repo records as STAGED, not applied',
  };
  cases.staged_migration_applied = {
    what: 'a migration the repo records as STAGED has been APPLIED to production — the exact '
        + 'failure of 2026-08-30, which went unnoticed for a full day',
    side: 'live',
    expect: `live-unexpected ${STAGED.sig}`,
    base: () => { const b = clone(base); b.functions.push(clone(STAGED)); return b; },
    rows: () => {
      const out = [...liveRows, { sig: STAGED.sig, body_md5: STAGED.replay.md5, norm_len: 64, mojibake: false }];
      return out.map((r) => (r.sig === '__census__' ? { ...r, norm_len: out.length - 1 } : r));
    },
  };

  const first = base.functions[0];
  cases.divergence_unexplained = {
    what: 'a live/replay divergence loses its recorded reason, so the baseline stops saying what '
        + 'was actually measured and starts merely asserting it',
    side: 'replay',
    expect: `unexplained ${first.sig}`,
    base: () => {
      const b = clone(base);
      const e = b.functions.find((x) => x.sig === first.sig);
      e.live = { ...e.live, md5: 'c'.repeat(32) };  // force a divergence…
      e.agree = false;
      delete e.why;                                  // …with nothing said about it
      return b;
    },
    rows: () => repRows,
    names: () => names,
  };

  cases.divergence_review_placeholder = {
    what: 'a re-baseline leaves --write\'s own "REVIEW <date>: …" placeholder in `why`. A '
        + 'non-empty string is not an explanation, and treating it as one would let the guard '
        + 'write its own alibi every time it was re-seeded',
    side: 'replay',
    expect: `unexplained ${first.sig}`,
    base: () => {
      const b = clone(base);
      const e = b.functions.find((x) => x.sig === first.sig);
      e.live = { ...e.live, md5: 'e'.repeat(32) };
      e.agree = false;
      e.why = 'REVIEW 2026-08-31: live and replay disagree and nobody has said why.';
      return b;
    },
    rows: () => repRows,
    names: () => names,
  };

  cases.repo_grew_an_overload = {
    what: 'the repo chain starts building a second signature under a tracked name. Every hash '
        + 'pin here names an EXACT signature, so an overload is invisible to all of them — and '
        + 'this catches it before it reaches production rather than after',
    side: 'replay',
    expect: `replay-extra ${pinned.name}(p_user uuid, p_slot integer, p_scale numeric)`,
    rows: () => {
      const out = [...repRows, {
        sig: `${pinned.name}(p_user uuid, p_slot integer, p_scale numeric)`,
        body_md5: 'd'.repeat(32), norm_len: 40, mojibake: false,
      }];
      return out.map((r) => (r.sig === '__census__' ? { ...r, norm_len: out.length - 1 } : r));
    },
  };

  cases.repo_stopped_building_it = {
    what: 'a migration stops creating a tracked function, or moves its arguments — while '
        + 'production still has it. A rebuild or a restore would then not reproduce the database',
    side: 'replay',
    expect: `replay-missing ${present.sig}`,
    rows: () => {
      const kept = repRows.filter((r) => r.sig !== present.sig);
      return kept.map((r) => (r.sig === '__census__' ? { ...r, norm_len: kept.length - 1 } : r));
    },
  };

  cases.mojibake_ack_rotted = {
    what: 'an acknowledged encoding fault is gone from production and the acknowledgement is '
        + 'still in the baseline. An ack list that rots in this direction stops being evidence',
    side: 'live',
    expect: `encoding-resolved ${moji ? moji.sig : present.sig}`,
    base: () => {
      const b = clone(base);
      const e = b.functions.find((x) => x.sig === (moji ? moji.sig : present.sig));
      e.live.mojibake = true;
      return b;
    },
    rows: () => liveRows.map((r) => ({ ...r, mojibake: false })),
  };

  /* ── THE DROP, AS THE CLASSIFIERS SEE IT ────────────────────────────────
     sweep() deciding "dropped" is only half of it. The other half is that a
     dropped name must not go silent: it stays in the measurement, so if either
     side still carries the body the guard says so. DROPPED is the name the
     sweep retired; DEAD_SIG is the signature that must no longer exist. */
  const DROPPED = 'hr_selftest_dropped_verb';
  const DEAD_SIG = `${DROPPED}(p_slot integer)`;
  const DROPMAP = () => new Map([[DROPPED, '9000-02-drop.sql']]);

  cases.dropped_and_gone_is_quiet = {
    what: 'a genuinely dropped function — absent from the replay and from the baseline — must '
        + 'produce NO finding. Without this the guard is red forever after any cleanup migration, '
        + 'and a permanently red guard is a deleted guard',
    side: 'replay',
    expectNone: true,
    dropped: DROPMAP,
    names: () => new Set([...names, DROPPED]),
    rows: () => repRows,
  };

  cases.drop_did_not_take_replay = {
    what: 'the chain says drop and the chain STILL BUILDS the body (a later file re-creates it at '
        + 'another arity, say). The drop must not be believed on its own word — the body is '
        + 'tracked again',
    side: 'replay',
    expect: `untracked ${DROPPED}`,
    dropped: DROPMAP,
    names: () => new Set([...names, DROPPED]),
    rows: () => {
      const out = [...repRows, { sig: DEAD_SIG, body_md5: 'f'.repeat(32), norm_len: 50, mojibake: false }];
      return out.map((r) => (r.sig === '__census__' ? { ...r, norm_len: out.length - 1 } : r));
    },
  };

  cases.dropped_but_live_still_has_it = {
    what: 'the repo dropped the function and PRODUCTION still carries it — the drop was never '
        + 'applied, or something re-created it. A deleted-in-the-repo privileged body still '
        + 'callable on production is exactly what this guard exists to see',
    side: 'live',
    expect: `live-extra ${DEAD_SIG}`,
    dropped: DROPMAP,
    rows: () => {
      const out = [...liveRows, { sig: DEAD_SIG, body_md5: 'f'.repeat(32), norm_len: 50, mojibake: false }];
      return out.map((r) => (r.sig === '__census__' ? { ...r, norm_len: out.length - 1 } : r));
    },
  };

  /* ── RULE `catalog`, BOTH SIDES (2026-11-14) ─────────────────────────────
     Both were silent before: the replay arm skipped a sig whose name no rule derived, and the live arm called such a
     name "not ours to police". The renamed body is clan_feast_call__ungated's shape: made by `alter function … rename
     to`, written under its own name by no migration, so the sweep cannot derive it and only the catalogue sees it. */
  const RENAMED = 'hr_selftest_gate_verb__ungated';
  cases.renamed_body_untracked = {
    what: 'the chain END builds a body no migration writes under its own name (the A9 rename made '
        + 'clan_feast_call__ungated) and the baseline has no entry: the drift the 2026-11-14 restore drill found',
    side: 'replay',
    expect: `untracked ${RENAMED}`,
    rows: () => {
      const out = [...repRows, { sig: `${RENAMED}(p_slot integer)`, body_md5: '1'.repeat(32), norm_len: 70, mojibake: false }];
      return out.map((r) => (r.sig === '__census__' ? { ...r, norm_len: out.length - 1 } : r));
    },
  };
  const HAND = 'hr_selftest_hand_added(p_x integer)';
  cases.hand_added_on_prod = {
    what: 'production carries a public function under a name no baseline entry or drop has ever named: applied by '
        + 'hand, so a rebuild from the repo would not have it',
    side: 'live',
    expect: `live-unknown ${HAND}`,
    rows: () => {
      const out = [...liveRows, { sig: HAND, body_md5: '2'.repeat(32), norm_len: 44, mojibake: false }];
      return out.map((r) => (r.sig === '__census__' ? { ...r, norm_len: out.length - 1 } : r));
    },
  };

  return { cases, liveRows, repRows, names };
}

async function selftest() {
  const base = await loadBaseline();
  const trackedNow = await sweep();
  const gone = droppedIn(trackedNow);
  /* The selftest proves the CLASSIFIER against a database synthesized from the baseline; grading the TREE is the
     plain run's job. A derived name the baseline does not record yet (a new pin on a staged migration, waiting for
     the Coordinator's re-measure: CLAUDE.md §2) is the plain run's `untracked` finding, not a false positive under
     every planted case here. A brand-new restate-only name was already quiet (the synthetic replay does not build
     it); a new PIN was not, which made --selftest a harness error on every lane that pins a body. Named, not hidden. */
  const baseNames = new Set(base.functions.map((e) => e.name));
  const only = restateOnlyOf(trackedNow);   // a restate-only name the synthetic replay does not build is skipped anyway
  const pending = [...trackedNow.keys()].filter((n) => !baseNames.has(n) && !gone.has(n) && !only.has(n)).sort();
  const derived = [...trackedNow.keys()].filter((n) => !pending.includes(n));
  if (pending.length) {
    console.log(`  note: ${pending.length} derived name(s) await a baseline entry; the plain run reports each as untracked: `
      + `${pending.join(', ')}`);
  }
  const { cases, liveRows, repRows, names } = selftestCases(base);

  // THE FALSE-POSITIVE FLOOR. If a production identical to the baseline already
  // produces findings, every case below would "pass" on the noise floor.
  censusOk(liveRows, 'synthetic live');
  const cleanLive = classifyLive(liveRows, base, gone).findings;
  const cleanRep = classifyReplay(repRows, base, derived, gone, only).findings;
  /* rule `restate`, both directions, on a REAL restate-only body: its baseline entry deleted is untracked while the
     replay builds it; a restated body the chain end does not build (a rolled-back probe) is no claim. */
  const onlyName = [...only].sort().find((n) => base.functions.some((e) => e.name === n));
  if (!onlyName) throw harness('--selftest: the baseline holds no restate-only body to plant on');
  const withoutOnly = () => { const b = clone(base); b.functions = b.functions.filter((e) => e.name !== onlyName); return b; };
  cases.restated_body_untracked = {
    what: 'a body ONE migration restates (no pin, under the chain rule) loses its baseline entry while the chain '
        + 'still builds it: the 2027-01-15 hr_social_resolve blind spot',
    side: 'replay', expect: `untracked ${onlyName}`, base: withoutOnly, rows: () => repRows,
  };
  cases.restated_probe_never_built = {
    what: 'a restated body the chain END does not build (2026-09-22 hr922_probe_emit, created inside a block that '
        + 'rolls back) has no entry to want: no finding',
    side: 'replay', expectNone: true, base: withoutOnly,
    rows: () => repRows.filter((r) => r.sig.split('(')[0] !== onlyName),
  };
  /* absenceLiterals' other half: 2027-04-24-tower-climb.sql asserts hr_tower_starts GONE, so no rule derives it;
     a chain END that builds it anyway is measured, and red. Only meaningful while the real sweep derives nothing
     under that name (else the derived arm says the same key for another reason): ABSENCE tower_climb_full_chain. */
  cases.absent_but_built_is_red = {
    what: 'a name a migration asserts GONE (no rule derives it) that the chain END still builds, with no baseline entry',
    side: 'replay', expect: 'untracked hr_tower_starts',
    rows: () => {
      const out = [...repRows, { sig: 'hr_tower_starts(p_user uuid, p_slot integer)', body_md5: '3'.repeat(32), norm_len: 66, mojibake: false }];
      return out.map((r) => (r.sig === '__census__' ? { ...r, norm_len: out.length - 1 } : r));
    },
  };
  if (cleanLive.length || cleanRep.length) {
    throw harness('--selftest: a database identical to the baseline produced '
      + `${cleanLive.length + cleanRep.length} finding(s), so every planted defect below would `
      + `pass for the wrong reason. First: ${(cleanLive[0] || cleanRep[0]).key}`);
  }
  console.log(`  clean floor: an identical database produces 0 findings over ${base.functions.length} tracked bodies`);

  /* ── THE DERIVATION'S OWN ANTI-VACUITY PROOF ────────────────────────────
     Everything above rests on sweep() finding the right functions. A patcher
     idiom sweep() cannot parse must be a LOUD harness error, never a silently
     shorter tracked set — a function dropped from the sweep is a function nobody
     is watching, and the guard would still print a confident green. Proven here
     against synthetic sources, so nothing writes to a real migration. */
  let bad = 0;
  const SHAPES = {
    unparseable_patcher: {
      what: 'a migration reads a body back through a shape sweep() cannot resolve',
      sql: 'do $$ declare v_src text; begin\n'
         + '  v_src := pg_get_functiondef(some_helper(v_target));\n'
         + '  execute replace(v_src, \'a\', \'b\');\nend $$;',
      expect: 'yielded NO signature',
    },
    unparseable_drop: {
      what: 'a migration drops functions in a shape sweep() cannot read (here: the comma-separated '
          + 'multi-drop). Half-reading a drop would retire a body from the tracked set silently',
      sql: "select pg_get_functiondef('public.hr_sel_x(p_slot integer)'::regprocedure);\n"
         + 'drop function if exists public.hr_sel_x(p_slot integer), public.hr_sel_y(p_slot integer);',
      expect: 'in a shape sweep() cannot read',
    },
    unparseable_temp_multi_drop: {
      what: 'a multi-drop that hides a public function behind a pg_temp one: the pg_temp reader must not '
          + 'swallow it (only the one-name pg_temp form is read)',
      sql: "select pg_get_functiondef('public.hr_sel_x(p_slot integer)'::regprocedure);\n"
         + 'drop function if exists pg_temp.hr_sel_tmp(uuid), public.hr_sel_x(p_slot integer);',
      expect: 'in a shape sweep() cannot read',
    },
    unresolvable_variable: {
      what: 'a patcher loops over signatures held somewhere sweep() cannot follow',
      sql: 'do $$ declare r record; begin\n'
         + '  for r in select sig from some_registry loop\n'
         + '    perform pg_get_functiondef(r.sig::regprocedure);\n  end loop;\nend $$;',
      expect: 'cannot resolve the signature',
    },
  };
  for (const [id, s] of Object.entries(SHAPES)) {
    let msg = null;
    try { await sweep(new Map([['9999-99-99-planted.sql', s.sql]])); }
    catch (e) { if (!e.harness) throw e; msg = e.message; }
    if (msg && msg.includes(s.expect)) console.log(`  ok  ${id.padEnd(26)} HARNESS: ${s.expect}`);
    else {
      console.error(`  ✗  ${id} — sweep() accepted a shape it cannot read (expected a harness `
        + `error matching /${s.expect}/).\n     ${s.what}`);
      process.exitCode = 1;
    }
  }
  // …and the same sweep must NOT cry wolf on a file that legitimately neither
  // authors nor reads a body, or the guard becomes unrunnable and gets deleted.
  const quiet = await sweep(new Map([['9999-99-99-quiet.sql',
    'create table if not exists public.hr_quiet (id int);\n'
    + "comment on function public.hr_apply(uuid, integer, jsonb) is 'prose';\n"
    + "do $$ begin if to_regprocedure('public.hr_quiet_fn(integer)') is null then raise notice 'absent'; end if; end $$;"]]));
  if (quiet.size !== Object.keys(FLOOR).length) {
    throw harness('--selftest: sweep() reported a tracked function for a migration that neither authors '
      + 'nor reads a body — the shape guard has a false-positive floor');
  }
  console.log(`  ok  ${'sweep_no_false_positive'.padEnd(26)} a body-free migration adds nothing`);

  /* ── 2027-01-15: A BODY RESTATED ONCE, OR PINNED BY A LITERAL OID, IS TRACKED ──
     The applied hr_social_resolve fix was invisible: ONE file restated it (under
     the chain rule's three) and its §0 pin read `md5(prosrc) … where oid =
     '<sig>'::regprocedure`, a shape no pin alternative matched. Each arm was red
     before the fix (the first by the restate rule, the second by the r[5] read). */
  const ONCE = {
    restated_once_is_tracked: {
      what: 'one migration creates or replaces a body and nothing pins it: production is believed to carry it',
      sql: 'create or replace function public.hr_sel_once(p_target text) returns uuid language sql stable as $b$ select null::uuid $b$;',
      name: 'hr_sel_once', rule: 'restate',
    },
    plain_create_is_tracked: {
      what: 'a plain `create function` (no `or replace`) authors a body too',
      sql: 'create function public.hr_sel_plain() returns int language sql as $b$ select 1 $b$;',
      name: 'hr_sel_plain', rule: 'restate',
    },
    literal_oid_prosrc_pin_is_read: {
      what: "the §0 pin of 2027-01-15-social-resolve-character-names.sql: md5(prosrc) where oid = '<sig>'::regprocedure",
      sql: 'do $m$ declare v_md5 text; begin\n'
         + "  select md5(prosrc) into v_md5 from pg_proc where oid = 'public.hr_sel_pinned(text)'::regprocedure;\n"
         + "  if v_md5 <> 'x' then raise exception 'PIN'; end if;\nend $m$;",
      name: 'hr_sel_pinned', rule: 'pin',
    },
  };
  for (const [id, c] of Object.entries(ONCE)) {
    const t = await sweep(new Map([['9999-99-99-once.sql', c.sql]]));
    const e = t.get(c.name);
    if (e && e.rules.has(c.rule) && !e.dropped) console.log(`  ok  ${id.padEnd(26)} ${c.name} tracked by ${c.rule}`);
    else {
      console.error(`  ✗  ${id} — expected ${c.name} tracked by rule ${c.rule}; got ${JSON.stringify(e ? [...e.rules] : null)}\n     ${c.what}`);
      process.exitCode = 1; bad += 1;
    }
  }

  /* AN OPS BODY'S OWN SELF-CHECK (1276): read when the file wrote that body above the read, refused in every other order. */
  {
    const mk = 'create or replace function hr_ops.hr_sel_ops(p numeric) returns int language sql as $b$ select 1 $b$;\n';
    const rd = "do $m$ declare v text; begin v := (select prosrc from pg_proc where oid = 'hr_ops.hr_sel_ops(numeric)'::regprocedure); end $m$;\n";
    const pub = rd.replace('hr_ops.hr_sel_ops(numeric)', 'public.hr_sel_pinned(text)');
    const tried = async (sql) => { try { return { t: await sweep(new Map([['9999-99-99-ops.sql', sql]])) }; } catch (e) { return { e: String(e && e.message || e) }; } };
    const arms = {
      ops_self_check_is_read: !(await tried(mk + rd)).e,
      ops_pin_of_another_body: /hr_ops\.hr_sel_ops/.test((await tried(rd)).e || ''),
      ops_read_before_the_body: /hr_ops\.hr_sel_ops/.test((await tried(rd + mk)).e || ''),
      ops_check_hides_no_pin: !!((await tried(mk + rd + pub)).t || new Map()).get('hr_sel_pinned'),
    };
    for (const [id, ok] of Object.entries(arms)) {
      if (ok) console.log(`  ok  ${id.padEnd(26)} an ops body's own self-check, and nothing more`);
      else { console.error(`  ✗  ${id} — the ops self-check rule is wrong (too narrow, or it swallows a pin)`); process.exitCode = 1; bad += 1; }
    }
  }

  /* ── THE DROP GRAMMAR, PROVEN IN BOTH DIRECTIONS ────────────────────────
     A drop is the only rule in this file that REMOVES something from the
     tracked set, so it is the only one that can quietly stop watching a live
     body. Each arm below plants a whole synthetic chain (nothing is written to
     a real migration) and asserts the DECISION, not just that sweep() ran. */
  const V = 'hr_selftest_dropped_verb';
  const PIN = `select pg_get_functiondef('public.${V}(p_slot integer)'::regprocedure);`;
  const DROP = `drop function if exists public.${V}(p_slot integer);`;
  const MAKE = `create or replace function public.${V}(p_slot integer) returns int language sql as $b$ select 1 $b$;`;
  const CHAINS = {
    genuine_drop_retires: {
      what: 'a real drop — nothing re-creates the body — retires the name, so the baseline is '
          + 'ALLOWED to have no entry for it (2026-09-07-drop-dead-server-objects.sql)',
      files: [['9000-01-a.sql', PIN], ['9000-02-drop.sql', DROP]],
      want: (t) => t.get(V) && t.get(V).dropped === '9000-02-drop.sql',
      why: 'expected sweep() to mark it dropped by 9000-02-drop.sql',
    },
    temp_drop_never_retires: {
      what: 'a pg_temp drop of the SAME name (2026-11-27-account-depot.sql drops its pg_temp.hr_depot_fold scratch '
          + 'function) is read, raises no harness error, and never retires the tracked public body',
      files: [['9000-01-a.sql', PIN], ['9000-02-temp.sql', `drop function if exists pg_temp.${V}(uuid);`]],
      want: (t) => t.get(V) && !t.get(V).dropped,
      why: 'expected the public body to stay TRACKED (no .dropped mark) after a pg_temp drop of the same name',
    },
    fake_drop_recreated_later: {
      what: 'a file says drop and a LATER file re-creates the body. The chain still builds it, so '
          + 'it must stay tracked — believing the drop would stop watching a live function',
      files: [['9000-01-a.sql', PIN], ['9000-02-drop.sql', DROP], ['9000-03-make.sql', MAKE]],
      want: (t) => t.get(V) && !t.get(V).dropped,
      why: 'expected the name to stay TRACKED (no .dropped mark) because a later file re-creates it',
    },
    dropping_file_lists_the_gone_body: {
      what: 'the 2026-10-22 delete-away shape: the dropping file also runs a LOOP-driven prosrc '
          + 'reader whose values list names the dropped body ("these must be gone"). An '
          + 'over-collected literal is a mention, not a build, so the drop is believed — and still '
          + 'measured on both sides (drop_did_not_take_replay / dropped_but_live_still_has_it)',
      files: [['9000-01-a.sql', PIN], ['9000-02-drop.sql', `${DROP}
`
        + "do $$ declare r record; v text; begin for r in select * from (values ('public.other_fn(integer)'), "
        + `('public.${V}(p_slot integer)')) t(sig) loop select prosrc into v from pg_proc p where p.oid = to_regprocedure(r.sig); `
        + 'end loop; end $$;']],
      want: (t) => t.get(V) && t.get(V).dropped === '9000-02-drop.sql',
      why: 'expected the drop to be believed when the only later mention is an over-collected literal',
    },
    later_loop_mention_is_not_a_rebuild: {
      what: 'a LATER file loop-driven reader over-collects the dropped name from a precondition '
          + '("hr_set_auto_eat must be gone", 2026-10-22-closed-mode-ungated-rpcs.sql). That is not '
          + 'a re-creation; the name stays dropped (and measured)',
      files: [['9000-01-a.sql', PIN], ['9000-02-drop.sql', DROP], ['9000-03-later.sql',
        "do $$ declare f text; v text; begin foreach f in array array['public.other_fn(integer)'] loop "
        + 'select prosrc into v from pg_proc p where p.oid = f::regprocedure; end loop; '
        + `if to_regprocedure('public.${V}(p_slot integer)') is not null then raise exception 'still here'; end if; end $$;`]],
      want: (t) => t.get(V) && t.get(V).dropped === '9000-02-drop.sql',
      why: 'expected a later over-collected mention not to count as a re-creation',
    },
    overload_survives_a_signature_drop: {
      what: 'K18, the 2026-10-22 delete-away shape: the file drops the pointer-era OVERLOAD '
          + 'hr_hunt_analyzer(uuid, integer) after C2 built hr_hunt_analyzer(p_slot integer, '
          + 'p_session uuid). A drop names a SIGNATURE; the surviving overload keeps the name tracked',
      files: [['9000-01-a.sql', `create or replace function public.${V}(p_user uuid, p_slot int) returns int language sql as $b$ select 1 $b$;`],
        ['9000-02-b.sql', `create or replace function public.${V}(p_slot integer, p_session uuid default null) returns int language sql as $b$ select 2 $b$;
select pg_get_functiondef('public.${V}(p_slot integer, p_session uuid)'::regprocedure);`],
        ['9000-03-drop.sql', `drop function if exists public.${V}(uuid, integer);`]],
      want: (t) => t.get(V) && !t.get(V).dropped,
      why: 'expected the name to stay TRACKED: only one of its two overloads was dropped',
    },
    every_overload_dropped_retires: {
      what: 'the other direction: both overloads dropped by signature (int vs integer, timestamptz '
          + 'vs timestamp with time zone) after their builds; the name is genuinely gone',
      files: [['9000-01-a.sql', `create or replace function public.${V}(p_user uuid, p_at timestamptz) returns int language sql as $b$ select 1 $b$;\n`
        + `create or replace function public.${V}(p_slot int) returns int language sql as $b$ select 2 $b$;
select pg_get_functiondef('public.${V}(p_slot integer)'::regprocedure);`],
        ['9000-02-drop.sql', `drop function if exists public.${V}(uuid, timestamp with time zone);\ndrop function if exists public.${V}(integer);`]],
      want: (t) => t.get(V) && t.get(V).dropped === '9000-02-drop.sql',
      why: 'expected sweep() to mark it dropped once every built overload is dropped',
    },
    bare_drop_drops_every_overload: {
      what: 'a drop with no argument list drops whatever overload exists',
      files: [['9000-01-a.sql', `create or replace function public.${V}(p_user uuid, p_slot int) returns int language sql as $b$ select 1 $b$;
select pg_get_functiondef('public.${V}(p_user uuid, p_slot integer)'::regprocedure);`],
        ['9000-02-drop.sql', `drop function if exists public.${V};`]],
      want: (t) => t.get(V) && t.get(V).dropped === '9000-02-drop.sql',
      why: 'expected a bare drop to retire the name',
    },
    create_then_drop_same_file_retires: {
      what: 'a self-check PROBE: one file creates a body and drops it a few lines later (2026-08-11-grant-hygiene.sql '
          + 'hr__hygiene_probe). Neither side ever carries it, so with rule `restate` it must retire or it reads '
          + '`untracked` forever',
      files: [['9000-01-probe.sql', `${MAKE}\n${DROP}`]],
      want: (t) => t.get(V) && t.get(V).dropped === '9000-01-probe.sql',
      why: 'expected a create-then-drop inside one file to retire the name',
    },
    drop_then_recreate_same_file: {
      what: 'the market_v2 idiom: one file drops a signature and re-creates it a few lines later. '
          + 'Ordering alone cannot separate them, so a build in the dropping file wins',
      files: [['9000-01-a.sql', PIN], ['9000-02-drop.sql', `${DROP}\n${MAKE}`]],
      want: (t) => t.get(V) && !t.get(V).dropped,
      why: 'expected the name to stay TRACKED when its dropping file also re-creates it',
    },
  };
  for (const [id, c] of Object.entries(CHAINS)) {
    const t = await sweep(new Map(c.files));
    if (c.want(t)) console.log(`  ok  ${id.padEnd(26)} ${t.get(V)?.dropped ? `dropped by ${t.get(V).dropped}` : 'stays tracked'}`);
    else {
      console.error(`  ✗  ${id} — ${c.why}; got ${JSON.stringify(t.get(V)?.dropped ?? null)}\n     ${c.what}`);
      process.exitCode = 1; bad += 1;
    }
  }

  /* ── AN ABSENCE ASSERTION IS NO PIN TARGET (absenceLiterals), BOTH DIRECTIONS ───────────────────────────
     Each loop shape takes its real target and skips a literal the file asserts GONE; a conditional or negated
     assertion is still taken (the safe direction); the real tower-climb file tracks its loop targets and not
     hr_tower_starts. The other half, a name asserted gone that the chain END still builds, is the classifier
     case absent_but_built_is_red and the --mutate case absent_asserted_but_built. */
  const LT = 'hr_selftest_loop_target', GN = 'hr_selftest_asserted_gone';
  const GONE_IF = (cond) => `if ${cond} then raise exception 'still here'; end if;`;
  const ABS = `to_regprocedure('public.${GN}(uuid,integer)') is not null`;
  const FD_LOOP = (tail) => `do $$ declare f text; v text; begin foreach f in array array['public.${LT}(integer)'] loop `
    + `v := pg_get_functiondef(f::regprocedure); end loop; ${tail} end $$;`;
  const PROSRC_LOOP = (tail) => `do $$ declare r record; v text; begin for r in select * from (values ('public.${LT}(integer)')) t(sig) loop `
    + `select prosrc into v from pg_proc p where p.oid = to_regprocedure(r.sig); end loop; ${tail} end $$;`;
  const ABSENCE = {
    functiondef_loop_skips_the_gone: {
      what: 'the tower-climb shape: a pg_get_functiondef(var::regprocedure) loop pin beside an or-chained absence assertion',
      files: [['9200-01-a.sql', FD_LOOP(GONE_IF(`to_regclass('public.x') is not null or ${ABS}`))]],
      want: (t) => t.has(LT) && !t.has(GN),
    },
    prosrc_loop_skips_the_gone: {
      what: 'the delete-away shape: a prosrc-by-oid loop pin beside a bare absence assertion',
      files: [['9200-01-a.sql', PROSRC_LOOP(GONE_IF(ABS))]],
      want: (t) => t.has(LT) && !t.has(GN),
    },
    conditional_absence_is_taken: {
      what: 'an `and` makes the absence conditional (2026-09-12-hr-rejections-journal.sql reads a body only if it exists): taken',
      files: [['9200-01-a.sql', FD_LOOP(GONE_IF(`${ABS} and position('x' in 'y') > 0`))]],
      want: (t) => t.has(LT) && t.has(GN),
    },
    negated_group_is_taken: {
      what: '`not (… is not null)` raises when the body is MISSING, a presence check: taken',
      files: [['9200-01-a.sql', FD_LOOP(GONE_IF(`not (${ABS})`))]],
      want: (t) => t.has(LT) && t.has(GN),
    },
    no_raise_is_taken: {
      what: 'a `then` that does not raise (`if … is not null then perform …`) asserts nothing: taken',
      files: [['9200-01-a.sql', FD_LOOP(`if ${ABS} then perform 1; end if;`)]],
      want: (t) => t.has(LT) && t.has(GN),
    },
  };
  const TC = '2027-04-24-tower-climb.sql';
  ABSENCE.tower_climb_real = {
    what: `the real ${TC}: its loop targets tracked, the hr_tower_starts it asserts gone not (the v0.2.135 red)`,
    files: [[TC, await readFile(join(MIGDIR, TC), 'utf8')]],
    want: (t) => t.has('hr_hunt_settle_session') && t.has('hr_hunt_admit') && !t.has('hr_tower_starts'),
  };
  ABSENCE.tower_climb_full_chain = {
    what: 'the whole chain derives nothing under hr_tower_starts (absent_but_built_is_red rests on it)',
    files: null,
    want: (t) => t.has('hr_hunt_settle_session') && !t.has('hr_tower_starts'),
  };
  for (const [id, c] of Object.entries(ABSENCE)) {
    const t = c.files ? await sweep(new Map(c.files)) : trackedNow;
    if (c.want(t)) console.log(`  ok  ${id.padEnd(26)} ${t.has(GN) || t.has('hr_tower_starts') ? 'the asserted name taken' : 'the asserted name skipped'}, the loop target tracked`);
    else {
      console.error(`  ✗  ${id} — got ${JSON.stringify([...t.keys()].filter((n) => [LT, GN, 'hr_tower_starts', 'hr_hunt_settle_session', 'hr_hunt_admit'].includes(n)))}\n     ${c.what}`);
      process.exitCode = 1; bad += 1;
    }
  }

  /* ── ATTRIBUTION, PROVEN IN BOTH DIRECTIONS ─────────────────────────────
     `touched_by` is the evidence apply-order-honesty.mjs grades a migration
     note against, so an over-wide attribution is a FALSE "it is APPLIED" out of
     the guard that exists to catch a false "it is STAGED". Arm 1 was RED before
     2026-09-22 — the sweep counted a read-only §4 assertion as a toucher and
     turned an honest STAGED note on 2026-09-22-frame-push-channel.sql into
     `stale-staged`. Arms 2 and 3 are the controls that keep the narrowing from
     becoming a silence: the two shapes that really do install a body must still
     be attributed. Synthetic sources; nothing is written to a real migration. */
  const A = 'hr_selftest_attrib_verb';
  const ASIG = `public.${A}(p_slot integer)`;
  const A_MAKE = `create or replace function ${ASIG} returns int language sql as $b$ select 1 $b$;`;
  const A_READ = 'do $$ declare v_txt text; begin\n'
    + `  v_txt := pg_get_functiondef('${ASIG}'::regprocedure);\n`
    + "  if position('select 1' in v_txt) = 0 then raise exception 'property gone'; end if;\nend $$;";
  const A_PATCH = 'do $$ declare v_src text; v_new text; begin\n'
    + `  v_src := pg_get_functiondef('${ASIG}'::regprocedure);\n`
    + "  v_new := replace(v_src, 'select 1', 'select 2');\n  execute v_new;\nend $$;";
  const touchedBy = (t) => [...(t.get(A) || { files: new Set() }).files].sort();
  const ATTRIB = {
    readonly_assert_is_not_a_toucher: {
      what: 'a migration READS a tracked body with pg_get_functiondef and only asserts a property '
          + 'on the text. It installs nothing, so it must not appear in touched_by — the '
          + '2026-09-22-frame-push-channel.sql / hr_tick_settle defect',
      files: [['9100-01-make.sql', A_MAKE], ['9100-02-assert.sql', A_READ]],
      want: ['9100-01-make.sql'],
    },
    anchored_patch_is_a_toucher: {
      what: 'the anchored-patch idiom — read the installed definition, edit it, execute the '
          + 'result — really does install a body and must stay attributed',
      files: [['9100-01-make.sql', A_MAKE], ['9100-02-patch.sql', A_PATCH]],
      want: ['9100-01-make.sql', '9100-02-patch.sql'],
    },
    restatement_is_a_toucher: {
      what: 'a literal `create or replace function` restatement is the plainest touch there is',
      files: [['9100-01-assert.sql', A_READ], ['9100-02-make.sql', A_MAKE]],
      want: ['9100-02-make.sql'],
    },
  };
  for (const [id, c] of Object.entries(ATTRIB)) {
    const got = touchedBy(await sweep(new Map(c.files)));
    if (got.join('|') === c.want.join('|')) console.log(`  ok  ${id.padEnd(26)} touched_by ${JSON.stringify(got)}`);
    else {
      console.error(`  ✗  ${id} — expected touched_by ${JSON.stringify(c.want)}, got `
        + `${JSON.stringify(got)}\n     ${c.what}`);
      process.exitCode = 1; bad += 1;
    }
  }

  /* ── ONE BLOCK, ONE SCOPE: AN EXISTENCE CHECK IS NOT A TOUCH (2027-05-17-scaled-best.sql, set/v0.2.141) ──
     The shape that made apply-order-honesty call an honest STAGED note `stale-staged`: §0 checks A exists
     (`to_regprocedure('…') is null`) and pins B in a LOOP (`pg_get_functiondef(v_r.fn::regprocedure)`), §2
     patches B in its own block with its own `v_def`. A is only named; B is really patched. Graded on touched_by
     AND through apply-order-honesty's own classify(), with a planted whole-file reader that must still produce
     the false verdict (so the case bites) and a real restatement of A that must still be `stale-staged`. */
  const B = 'hr_selftest_scope_patched';
  const BSIG = `public.${B}(p_slot integer)`;
  const B_MAKE = `create or replace function ${BSIG} returns int language sql as $b$ select 1 $b$;`;
  /* The loops here range over an ARRAY, a record no static reading binds (since 2026-12-03 a VALUES list of literals is
     read, valuesTargets): these cases prove the scoping and the loud direction for a loop nobody can name. */
  const GATE = 'do $mig$\ndeclare v_r record; v_def text;\nbegin\n'
    + `  if to_regprocedure('${ASIG.replace('(p_slot integer)', '(integer)')}') is null then raise exception 'PRECONDITION: A first'; end if;\n`
    + `  for v_r in select unnest(array['${BSIG}']) as fn loop\n`
    + '    v_def := pg_get_functiondef(v_r.fn::regprocedure);\n'
    + `    if md5(v_def) is distinct from '${'0'.repeat(32)}' then raise exception 'PIN: % moved', v_r.fn; end if;\n  end loop;\nend $mig$;\n`;
  const SPLICE = 'do $mig$\ndeclare v_def text;\nbegin\n'
    + `  v_def := pg_get_functiondef('${BSIG}'::regprocedure);\n`
    + "  execute replace(v_def, 'select 1', 'select 2');\nend $mig$;\n";
  const SCOPED = GATE + SPLICE;
  const RESTATED = SCOPED + `${A_MAKE.replace('select 1', 'select 3')}\n`;
  /* a real loop-driven patcher reads and executes in ONE block: still `all`, so A (named in it) is still attributed */
  const ONE_BLOCK_LOOP = 'do $mig$\ndeclare v_r record; v_def text;\nbegin\n'
    + `  if to_regprocedure('${ASIG}') is null then raise exception 'A first'; end if;\n`
    + `  for v_r in select unnest(array['${BSIG}']) as fn loop\n`
    + "    v_def := pg_get_functiondef(v_r.fn::regprocedure);\n    execute replace(v_def, 'select 1', 'select 2');\n  end loop;\nend $mig$;\n";
  const REG_CONST = `do $mig$\ndeclare c_fn constant regprocedure := '${BSIG}'::regprocedure; v_def text := pg_get_functiondef(c_fn);\nbegin\n`
    + `  if to_regprocedure('${ASIG}') is null then raise exception 'A first'; end if;\n`
    + "  if md5((select p.prosrc from pg_proc p where p.oid = c_fn)) <> 'x' then raise exception 'moved'; end if;\n"
    + "  execute replace(v_def, 'select 1', 'select 2');\nend $mig$;\n";
  const OID_VAR = REG_CONST.replace(`c_fn constant regprocedure := '${BSIG}'::regprocedure`, `c_fn oid := to_regprocedure('${BSIG}')`);
  const COPY = `do $mig$\ndeclare v_def text := pg_get_functiondef('${ASIG}'::regprocedure); v_e jsonb;\nbegin\n`
    + `  for v_e in select e.value from jsonb_array_elements(jsonb_build_array(jsonb_build_array('${ASIG.slice(0, -1)}', '${BSIG.slice(0, -1)}'))) e loop\n`
    + "    v_def := replace(v_def, v_e->>0, v_e->>1);\n  end loop;\n  execute v_def;\nend $mig$;\n";
  const filesOf = (third) => [['9100-01-make-a.sql', A_MAKE], ['9100-02-make-b.sql', B_MAKE], ['9100-03-last.sql', third]];
  const SCOPE = {
    existence_check_beside_a_patch_block: { files: filesOf(SCOPED), a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'A named only in a §0 existence check, B pinned in a loop there and patched in its own block: A is not touched by the file, B is' },
    restatement_beside_the_same_blocks: { files: filesOf(RESTATED), a: ['9100-01-make-a.sql', '9100-03-last.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'the same file restating A outright is A\'s toucher (the narrowing never hides a real install)' },
    regprocedure_constant_patcher: { files: filesOf(REG_CONST), a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'a body read and spliced through a regprocedure constant is that constant\'s body, and no other the file names' },
    oid_variable_patcher: { files: filesOf(OID_VAR), a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'a body read and spliced through an oid looked up once by a literal is that body, and no other the file names' },
    body_copied_under_another_name: { files: filesOf(COPY), a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'A\'s body read, its header turned into B\'s and executed: the file installs B, and A stays as it was (3266-sell-many-rares.sql)' },
    loop_patcher_in_one_block: { files: filesOf(ONE_BLOCK_LOOP), a: ['9100-01-make-a.sql', '9100-03-last.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'a loop-driven patcher that reads and executes in one block cannot name its target, so every literal it names is attributed (the loud direction stays)' },
  };
  const filesFor = (t, n) => [...(t.get(n) || { files: new Set() }).files].sort();
  for (const [id, c] of Object.entries(SCOPE)) {
    const t = await sweep(new Map(c.files));
    const ga = filesFor(t, A), gb = filesFor(t, B);
    if (t.has(A) && ga.join('|') === c.a.join('|') && gb.join('|') === c.b.join('|')) console.log(`  ok  ${id.padEnd(26)} A ${JSON.stringify(ga)}, B ${JSON.stringify(gb)}`);
    else {
      console.error(`  ✗  ${id} — A tracked ${t.has(A)}, touched_by A ${JSON.stringify(ga)} (want ${JSON.stringify(c.a)}), B ${JSON.stringify(gb)} (want ${JSON.stringify(c.b)})\n     ${c.what}`);
      process.exitCode = 1; bad += 1;
    }
  }
  /* the planted whole-file reader (the pre-2026-11-19 sweep) must read SCOPED as a loop patcher: the case bites */
  const oldAll = anchoredPatches(codeOnly(SCOPED), { oneScope: true }).all, newAll = anchoredPatches(codeOnly(SCOPED)).all;
  if (oldAll && !newAll) console.log('  ok  planted_whole_file_reader      the old one-namespace reading calls the file a loop patcher; the scoped one does not');
  else { console.error(`  ✗  planted_whole_file_reader — whole-file all=${oldAll} (want true), scoped all=${newAll} (want false)`); process.exitCode = 1; bad += 1; }
  /* ...and through apply-order-honesty: the file last in the order, its note STAGED, production carrying A's body */
  const { classify } = await import('./apply-order-honesty.mjs');
  const verdict = async (third, plant = false) => {
    const touched = filesFor(await sweep(new Map(filesOf(third)), undefined, typeof plant === 'object' ? plant : { oneScope: plant }), A);
    const order = { order: filesOf(third).map(([f]) => f), _order_notes: { '9100-03-last.sql': 'STAGED, NOT APPLIED - REVIEW ONLY; the Coordinator applies.' } };
    const md5 = 'c'.repeat(32);
    const base = { functions: [{ sig: `${A}(p_slot integer)`, name: A, touched_by: touched, live: { md5 }, replay: { md5 } }] };
    return classify(order, base).findings.map((f) => f.key);
  };
  for (const [id, third, plant, want] of [
    ['honesty_existence_check_is_silent', SCOPED, false, []],
    ['honesty_planted_old_reader_is_red', SCOPED, true, ['stale-staged 9100-03-last.sql']],
    ['honesty_restatement_stays_red', RESTATED, false, ['stale-staged 9100-03-last.sql']],
  ]) {
    const got = await verdict(third, plant);
    if (got.join('|') === want.join('|')) console.log(`  ok  ${id.padEnd(32)} ${got.join(', ') || 'no finding'}`);
    else { console.error(`  ✗  ${id} — apply-order-honesty said ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); process.exitCode = 1; bad += 1; }
  }

  /* ── A BODY KEPT IN A SETTING IS THE KEEP'S OWN TARGETS (2026-12-03, 1017 / 1040 on the set/v0.2.144 reseed) ──
     §0 pins A and B in a LOOP (prosrc where oid = to_regprocedure(v_sig): every literal of the file is taken), §0b keeps a
     body in a setting, the last block puts it back with `execute current_setting(…)`. The put-back restates what the stash
     read names and nothing else, so a keep of B leaves A (only pinned) unattributed. Controls, the loud direction: a stash
     that names no body, names it with `not in`, or a setting no body read fills, is still `all`; a keep naming A is A's
     toucher. The planted pre-fix reader (noSettings) reads every keep as `all` (the case bites), through classify() too,
     and on the REAL 1017 / 1040 text. */
  const PIN_AB = 'do $mig$\ndeclare v_sig text; v_md5 text;\nbegin\n'
    + `  for v_sig in values ('${ASIG}'), ('${BSIG}') loop\n`
    + '    select md5(prosrc) into v_md5 from pg_proc where oid = to_regprocedure(v_sig);\n'
    + "    if v_md5 is null then raise exception 'PIN: %', v_sig; end if;\n  end loop;\nend $mig$;\n";
  const STASH = (pick) => "do $keep$\nbegin\n  perform set_config('hr.keep_t', coalesce((select string_agg(pg_get_functiondef(p.oid), E';\\n' "
    + `order by p.proname) from pg_proc p\n    where p.pronamespace = 'public'::regnamespace and ${pick}), ''), false);\nend $keep$;\n`;
  const PUT_BACK = "do $keep$\nbegin\n  if coalesce(current_setting('hr.keep_t', true), '') <> '' then\n    execute current_setting('hr.keep_t');\n"
    + "  end if;\n  perform set_config('hr.keep_t', '', false);\nend $keep$;\n";
  const KEEP_OF = (pick) => PIN_AB + STASH(pick) + PUT_BACK;
  const KEEP_B = KEEP_OF(`p.proname in ('${B}')`);
  const KEEP_A = KEEP_OF(`p.proname in ('${A}')`);
  const BOTH = { a: ['9100-01-make-a.sql', '9100-03-last.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'] };
  const KEEP = {
    keep_restates_only_what_it_names: { third: KEEP_B, a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'a keep of B (proname in) put back by execute current_setting: B is touched, A (only pinned in the loop) is not' },
    keep_by_oid_literal: { third: KEEP_OF(`p.oid = 'public.${B}(integer)'::regprocedure`), a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'the 1079 shape, a keep read by one oid literal: the same narrowing' },
    keep_naming_a_touches_a: { third: KEEP_A, a: ['9100-01-make-a.sql', '9100-03-last.sql'], b: ['9100-02-make-b.sql'],
      what: 'a keep that names A really puts A back: A is touched (the narrowing never hides a real install)' },
    keep_naming_no_body_stays_all: { third: KEEP_OF("p.prosrc like '%x%'"), ...BOTH,
      what: 'a stash whose read names no body cannot say what it puts back: every literal is attributed, as before' },
    keep_not_in_stays_all: { third: KEEP_OF(`p.proname not in ('${B}')`), ...BOTH,
      what: 'proname NOT IN keeps everything else: not a positive name, so every literal is attributed' },
    keep_widened_by_a_pattern_stays_all: { third: KEEP_OF(`(p.proname in ('${B}') or p.proname like 'hr_selftest_%')`), ...BOTH,
      what: 'a named keep widened by a pattern keeps more than it names: one mention it cannot read and every literal is attributed' },
    setting_without_a_body_stays_all: { third: PIN_AB + "do $keep$\nbegin\n  perform set_config('hr.keep_t', 'select 1', false);\nend $keep$;\n" + PUT_BACK, ...BOTH,
      what: 'a setting no pg_get_functiondef fills is no stash: its execute is still an unreadable patch' },
  };
  for (const [id, c] of Object.entries(KEEP)) {
    const t = await sweep(new Map(filesOf(c.third)));
    const ga = filesFor(t, A), gb = filesFor(t, B);
    if (t.has(A) && t.has(B) && ga.join('|') === c.a.join('|') && gb.join('|') === c.b.join('|')) console.log(`  ok  ${id.padEnd(32)} A ${JSON.stringify(ga)}, B ${JSON.stringify(gb)}`);
    else {
      console.error(`  ✗  ${id} — A tracked ${t.has(A)} ${JSON.stringify(ga)} (want ${JSON.stringify(c.a)}), B tracked ${t.has(B)} ${JSON.stringify(gb)} (want ${JSON.stringify(c.b)})\n     ${c.what}`);
      process.exitCode = 1; bad += 1;
    }
  }
  const keepOld = anchoredPatches(codeOnly(KEEP_B), { settings: false }), keepNew = anchoredPatches(codeOnly(KEEP_B));
  if (keepOld.all && !keepNew.all && [...keepNew.names].join('|') === B) console.log('  ok  planted_no_settings_reader      the pre-fix reading calls the keep a patcher of anything; the new one names B');
  else { console.error(`  ✗  planted_no_settings_reader — old all=${keepOld.all} (want true), new all=${keepNew.all} names ${JSON.stringify([...keepNew.names])} (want false, [B])`); process.exitCode = 1; bad += 1; }
  for (const [id, third, plant, want] of [
    ['honesty_keep_of_b_is_silent', KEEP_B, false, []],
    ['honesty_planted_no_settings_is_red', KEEP_B, { noSettings: true }, ['stale-staged 9100-03-last.sql']],
    ['honesty_keep_of_a_stays_red', KEEP_A, false, ['stale-staged 9100-03-last.sql']],
  ]) {
    const got = await verdict(third, plant);
    if (got.join('|') === want.join('|')) console.log(`  ok  ${id.padEnd(32)} ${got.join(', ') || 'no finding'}`);
    else { console.error(`  ✗  ${id} — apply-order-honesty said ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); process.exitCode = 1; bad += 1; }
  }
  /* the REAL files: 1017 pins hr_farm_lock and keeps only the tend plan and view; 1040 reads hr_put_client_state__ungated in its
     self-check and keeps only hr_apply. Graded alone (each file its own order); the planted pre-fix reader must attribute the pins. */
  const REAL_KEEP = [
    ['1017-tend-the-field.sql', 'hr_farm_lock', 'hr_farm_tend_plan'],
    ['1040-rested-bank-cut.sql', 'hr_put_client_state__ungated', 'hr_apply'],
  ];
  for (const [file, pinned, kept] of REAL_KEEP) {
    const src = new Map([[file, await readFile(join(MIGDIR, file), 'utf8')]]);
    const now = await sweep(src), was = await sweep(src, undefined, { noSettings: true });
    const fp = (t, n) => (t.has(n) ? filesFor(t, n) : null);
    const ok = fp(now, pinned) && !fp(now, pinned).length && (fp(now, kept) || []).includes(file) && (fp(was, pinned) || []).includes(file);
    if (ok) console.log(`  ok  real_keep_${file.slice(0, 4)}                   ${pinned} tracked, not touched (the pre-fix reader touched it); ${kept} touched`);
    else { console.error(`  ✗  real_keep_${file.slice(0, 4)} — ${pinned} now ${JSON.stringify(fp(now, pinned))} (want []), pre-fix ${JSON.stringify(fp(was, pinned))} (want [${file}]), ${kept} ${JSON.stringify(fp(now, kept))}`); process.exitCode = 1; bad += 1; }
  }

  /* ── A VALUES-DRIVEN SPLICE IS ITS `fn` TARGETS (2026-12-03, 1124-removed-by.sql on the set reseed) ──
     §0 checks A exists and pins B in a prosrc loop (every literal of the file is taken, so both are TRACKED); §2 splices B
     from a VALUES list whose replacement text CALLS A. Only B is touched. Controls, the loud direction: an expression cell
     or a column the alias does not have is `all`; a splice whose fn is A touches A. An `execute` line or a VALUES loop
     inside the replacement text is data, never a patch or a binding. The planted pre-fix reader (noValues) reads the splice
     as `all` (the case bites), through classify() too, and on the REAL 1124 text: hr_character_name tracked, not touched,
     and a STAGED note on a real splice target still red. */
  const ASIG_I = `public.${A}(integer)`, BSIG_I = `public.${B}(integer)`;
  const PIN_A_B = 'do $mig$\ndeclare v_r record; v_md5 text;\nbegin\n'
    + `  if to_regprocedure('${ASIG_I}') is null then raise exception 'PRECONDITION: A first'; end if;\n`
    + `  for v_r in select * from (values ('${BSIG_I}', '${'0'.repeat(32)}')) t(fn, pre) loop\n`
    + '    select md5(prosrc) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);\n'
    + "    if v_md5 is distinct from v_r.pre then raise exception 'PIN: % moved', v_r.fn; end if;\n  end loop;\nend $mig$;\n";
  const VSPLICE = (fnCell, { col = 'fn', repl = `$b$ select public.${A}(1) $b$`, more = '' } = {}) => PIN_A_B
    + 'do $mig$\ndeclare v_r record; v_def text;\nbegin\n'
    + `  for v_r in select * from (values\n    (1, ${fnCell},\n     $a$ select 1 $a$,\n     ${repl})${more}\n  ) t(n, fn, find, repl) order by n loop\n`
    + `    v_def := replace(pg_get_functiondef(v_r.${col}::regprocedure), chr(13), '');\n`
    + '    execute replace(v_def, v_r.find, v_r.repl);\n  end loop;\nend $mig$;\n';
  const SPLICE_B = VSPLICE(`'${BSIG_I}'`), SPLICE_A = VSPLICE(`'${ASIG_I}'`);
  const VALUES_CASES = {
    values_splice_touches_only_its_fn: { third: SPLICE_B, a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'the 1124 shape: A existence-checked in §0 and CALLED in the replacement text, B the splice\'s fn: B is touched, A is not' },
    values_splice_of_a_touches_a: { third: SPLICE_A, a: ['9100-01-make-a.sql', '9100-03-last.sql'], b: ['9100-02-make-b.sql'],
      what: 'a splice whose fn is A really patches A: A is touched (the narrowing never hides a real install)' },
    values_cell_an_expression_stays_all: {
      third: VSPLICE(`'${BSIG_I}'`, { more: `,\n    (2, 'public.' || '${B}(integer)', $a$ select 1 $a$, $b$ select 2 $b$)` }), ...BOTH,
      what: 'one fn cell that is an expression (beside a literal one) cannot be read: every literal is attributed, as before' },
    values_nearest_loop_binds: {
      third: `${PIN_A_B}do $mig$\ndeclare v_r record; v_def text; v_md5 text;\nbegin\n`
        + `  for v_r in select * from (values ('${ASIG_I}', 'pre')) t(fn, pre) loop\n    v_md5 := md5(pg_get_functiondef(v_r.fn::regprocedure));\n  end loop;\n`
        + `  for v_r in select * from (values (1, '${BSIG_I}', $a$ select 1 $a$, $b$ select 2 $b$)) t(n, fn, find, repl) order by n loop\n`
        + "    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');\n    execute replace(v_def, v_r.find, v_r.repl);\n  end loop;\nend $mig$;\n",
      a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'two VALUES loops bind v_r in one block (a pin of A, then the splice of B): the splice\'s read is bound by the loop nearest before it' },
    values_column_not_in_the_alias_stays_all: { third: VSPLICE(`'${BSIG_I}'`, { col: 'sig' }), ...BOTH,
      what: 'a read of a column the alias does not name binds nothing: every literal is attributed, as before' },
    execute_in_replacement_text_is_data: { third: VSPLICE(`'${BSIG_I}'`, { repl: `$b$\n  execute v_sql;\n  perform public.${A}(1);\n$b$` }),
      a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'an `execute` line inside the replacement body is text the splice writes, not an unreadable patch of this file' },
    values_loop_in_a_replacement_is_no_binding: {
      third: VSPLICE(`'${BSIG_I}'`, { repl: `$b$\n  for v_r in select * from (values ('${ASIG_I}')) t(fn) loop perform 1; end loop;\n$b$` }),
      a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'],
      what: 'a VALUES loop written inside the replacement body is the list\'s data: the splice\'s own loop binds v_r, so B is touched, not A' },
  };
  for (const [id, c] of Object.entries(VALUES_CASES)) {
    const t = await sweep(new Map(filesOf(c.third)));
    const ga = filesFor(t, A), gb = filesFor(t, B);
    if (t.has(A) && t.has(B) && ga.join('|') === c.a.join('|') && gb.join('|') === c.b.join('|')) console.log(`  ok  ${id.padEnd(32)} A ${JSON.stringify(ga)}, B ${JSON.stringify(gb)}`);
    else {
      console.error(`  ✗  ${id} — A tracked ${t.has(A)} ${JSON.stringify(ga)} (want ${JSON.stringify(c.a)}), B tracked ${t.has(B)} ${JSON.stringify(gb)} (want ${JSON.stringify(c.b)})\n     ${c.what}`);
      process.exitCode = 1; bad += 1;
    }
  }
  const vOld = anchoredPatches(codeOnly(SPLICE_B), { values: false }), vNew = anchoredPatches(codeOnly(SPLICE_B));
  if (vOld.all && !vNew.all && [...vNew.names].join('|') === B) console.log('  ok  planted_no_values_reader        the pre-fix reading calls the splice a patcher of anything; the new one names B');
  else { console.error(`  ✗  planted_no_values_reader — old all=${vOld.all} (want true), new all=${vNew.all} names ${JSON.stringify([...vNew.names])} (want false, [B])`); process.exitCode = 1; bad += 1; }
  const VALUES_HONESTY = [
    ['honesty_values_splice_is_silent', SPLICE_B, false, []],
    ['honesty_planted_no_values_is_red', SPLICE_B, { noValues: true }, ['stale-staged 9100-03-last.sql']],
    ['honesty_values_splice_of_a_is_red', SPLICE_A, false, ['stale-staged 9100-03-last.sql']],
  ];
  for (const [id, third, plant, want] of VALUES_HONESTY) {
    const got = await verdict(third, plant);
    if (got.join('|') === want.join('|')) console.log(`  ok  ${id.padEnd(32)} ${got.join(', ') || 'no finding'}`);
    else { console.error(`  ✗  ${id} — apply-order-honesty said ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); process.exitCode = 1; bad += 1; }
  }
  /* 1124 graded alone (its own order), its note STAGED, production carrying every body the chain builds. The VALUES-loop arms read
     the FROZEN splice text (tests/fixtures/live-hash-1124-values-splice.sql, 1124 before d9fea8e36b restated its two readers whole):
     the real file has no splice left, so on it the pre-fix reader is silent too and those arms would prove nothing. The real file
     keeps its own arms: its whole bodies touch kick and section view, never the hr_character_name they call. */
  const R1124 = '1124-removed-by.sql';
  const REAL_VALUES = [];
  {
    const fp = (t, n) => (t.has(n) ? filesFor(t, n) : null);
    const order = { order: [R1124], _order_notes: { [R1124]: 'STAGED, NOT APPLIED (planted).' } };
    const md5 = 'd'.repeat(32);
    const keys = (t, n) => classify(order, { functions: [{ sig: `${n}(planted)`, name: n, touched_by: fp(t, n) || [], live: { md5 }, replay: { md5 } }] })
      .findings.map((f) => f.key);
    const RED = [`stale-staged ${R1124}`];
    const frozen = new Map([[R1124, await readFile(join(ROOT, 'tests/fixtures/live-hash-1124-values-splice.sql'), 'utf8')]]);
    const fNow = await sweep(frozen), fWas = await sweep(frozen, undefined, { noValues: true });
    const real = new Map([[R1124, await readFile(join(MIGDIR, R1124), 'utf8')]]);
    const rNow = await sweep(real);
    REAL_VALUES.push(
      ['frozen_1124_call_is_not_a_touch', fp(fNow, 'hr_character_name') !== null && !fp(fNow, 'hr_character_name').length
        && (fp(fWas, 'hr_character_name') || []).includes(R1124)
        && ['hr_hunt_party_kick', 'hr_hunt_section_view'].every((n) => (fp(fNow, n) || []).includes(R1124)),
        `hr_character_name ${JSON.stringify(fp(fNow, 'hr_character_name'))} (pre-fix ${JSON.stringify(fp(fWas, 'hr_character_name'))}), `
        + `kick ${JSON.stringify(fp(fNow, 'hr_hunt_party_kick'))}, section view ${JSON.stringify(fp(fNow, 'hr_hunt_section_view'))}`],
      ['frozen_1124_honesty_called_name_silent', keys(fNow, 'hr_character_name').join('|') === '' && keys(fWas, 'hr_character_name').join('|') === RED.join('|'),
        `hr_character_name: ${JSON.stringify(keys(fNow, 'hr_character_name'))} (pre-fix reader ${JSON.stringify(keys(fWas, 'hr_character_name'))})`],
      ['frozen_1124_honesty_splice_target_red', keys(fNow, 'hr_hunt_party_kick').join('|') === RED.join('|'),
        `hr_hunt_party_kick: ${JSON.stringify(keys(fNow, 'hr_hunt_party_kick'))}`],
      ['real_1124_call_is_not_a_touch', !(fp(rNow, 'hr_character_name') || []).length
        && ['hr_hunt_party_kick', 'hr_hunt_section_view'].every((n) => (fp(rNow, n) || []).includes(R1124)),
        `hr_character_name ${JSON.stringify(fp(rNow, 'hr_character_name'))}, kick ${JSON.stringify(fp(rNow, 'hr_hunt_party_kick'))}, `
        + `section view ${JSON.stringify(fp(rNow, 'hr_hunt_section_view'))}`],
      ['real_1124_honesty_splice_target_red', keys(rNow, 'hr_hunt_party_kick').join('|') === RED.join('|'),
        `hr_hunt_party_kick: ${JSON.stringify(keys(rNow, 'hr_hunt_party_kick'))}`],
    );
  }
  /* the narrowing must not drop a real install the over-collection used to cover: a file that CREATES an aggregate touches it
     (1047 creates hr_ledger_meta_fold; it was credited only by its splice's `all` until the splice was read) */
  {
    const AGG = 'hr_selftest_agg';
    const AGG_MAKE = 'create or replace function public.hr_selftest_agg_step(a jsonb, b jsonb) returns jsonb language sql immutable as $s$ select a || b $s$;\n'
      + `create or replace aggregate public.${AGG}(jsonb) (sfunc = public.hr_selftest_agg_step, stype = jsonb, initcond = '{}');\n`;
    const AGG_PIN = `do $chk$\ndeclare v text;\nbegin\n  foreach v in array array['public.${AGG}(jsonb)'] loop\n`
      + "    if (select md5(prosrc) from pg_proc where oid = to_regprocedure(v)) is null then raise exception 'gone %', v; end if;\n  end loop;\nend $chk$;\n";
    const t = await sweep(new Map([['9100-01-agg.sql', AGG_MAKE + AGG_PIN], ['9100-02-pin.sql', AGG_PIN]]));
    const real = await sweep(new Map([['1047-hourly-journal.sql', await readFile(join(MIGDIR, '1047-hourly-journal.sql'), 'utf8')]]));
    const got = filesFor(t, AGG), gotReal = filesFor(real, 'hr_ledger_meta_fold');
    REAL_VALUES.push(['aggregate_create_is_a_touch', t.has(AGG) && got.join('|') === '9100-01-agg.sql' && gotReal.join('|') === '1047-hourly-journal.sql',
      `${AGG} touched_by ${JSON.stringify(got)} (want the creating file only), real hr_ledger_meta_fold ${JSON.stringify(gotReal)} (want 1047)`]);
  }
  for (const [id, ok, said] of REAL_VALUES) {
    if (ok) console.log(`  ok  ${id.padEnd(36)} ${said}`);
    else { console.error(`  ✗  ${id} — ${said}`); process.exitCode = 1; bad += 1; }
  }

  /* ── NAMING IS NOT TOUCHING (2026-12-04, 1129-press-keys-hold.sql on the set reseed; UNREAD_PATCHERS) ──
     The reader's new shapes, each beside an existence check of A (A only named) in the PIN_A_B block: a splice anchor that ends
     on a comment line (sqlCode), a DECLARE-line body read, a variable that only holds literal SQL, a foreach array, and a loop
     that REBINDS the read's variable (unread, so the raw verdict credits both). Then the census on a graded sweep: an unread
     patcher stops the sweep unless declared; a declaration credits only its targets ('*' the old reading); a stale or wrong
     declaration is red; through classify() a declared target's STAGED note is still stale-staged. And the REAL 1129. */
  const READ_B = (body) => `${PIN_A_B}do $mig$\ndeclare v_r record; v_def text; v_sig text; v_x int; v_n bigint;\n${body}end $mig$;\n`;
  const COMMENT_ANCHOR = VSPLICE(`'${BSIG_I}'`, { repl: '$b$ select 2;\n  -- the stacks, in order,$b$' })
    .replace('$a$ select 1 $a$', '$a$ select 1;\n  -- the stacks, in order,$a$');
  const DECL_READ = `${PIN_A_B}do $mig$\ndeclare\n  v_fn constant text := '${BSIG_I}';\n  v_def text := replace(pg_get_functiondef(v_fn::regprocedure), chr(13), '');\n`
    + "begin\n  execute replace(v_def, 'select 1', 'select 2');\nend $mig$;\n";
  const LITERAL_VAR = `${PIN_A_B}do $mig$\ndeclare\n  c_q constant text := 'select count(*) from pg_proc '\n    'where proname = $1';\n  v_n bigint;\n`
    + `begin\n  execute c_q into v_n using '${B}';\nend $mig$;\n`;
  const FOREACH = READ_B(`begin\n  foreach v_sig in array array['${BSIG_I}'] loop\n    v_def := pg_get_functiondef(v_sig::regprocedure);\n`
    + "    execute replace(v_def, 'select 1', 'select 2');\n  end loop;\n");
  const REBOUND = READ_B(`begin\n  foreach v_sig in array array['${ASIG_I}'] loop\n    perform md5(pg_get_functiondef(v_sig::regprocedure));\n  end loop;\n`
    + `  for v_sig, v_x in select * from (values ('${BSIG_I}', 1)) t loop\n    v_def := pg_get_functiondef(v_sig::regprocedure);\n`
    + "    execute replace(v_def, 'select 1', 'select 2');\n  end loop;\n");
  const ONLY_B = { a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql', '9100-03-last.sql'] };
  const NAMING = {
    comment_line_ends_an_anchor: { third: COMMENT_ANCHOR, ...ONLY_B,
      what: 'the 1129 shape: the anchor and its replacement end on a comment line inside their dollar quotes; read as a lexer reads it, the list parses and only B is touched' },
    comment_line_planted_line_reader: { third: COMMENT_ANCHOR, plant: { lineComments: true }, ...BOTH,
      what: 'the pre-fix line reader drops that line with the closing $a$: the splice reads as anything and A is credited (the case bites)' },
    declare_line_body_read: { third: DECL_READ, ...ONLY_B,
      what: 'a body read in a DECLARE line (`v_def text := replace(pg_get_functiondef(v_fn::regprocedure), …)`) lands in v_def, not in `text`' },
    literal_variable_execute: { third: LITERAL_VAR, a: ['9100-01-make-a.sql'], b: ['9100-02-make-b.sql'],
      what: 'an execute of a variable that only holds literal SQL (adjacent literals) installs no read body: nothing is touched' },
    literal_then_read_into_is_a_patch: {
      third: READ_B(`  v_q text := 'select 1';\nbegin\n  select pg_get_functiondef('${BSIG_I}'::regprocedure) into v_q;\n  execute v_q;\n`), ...ONLY_B,
      what: 'a variable that starts as a literal and is then handed a body read (`select … into`) is a patch of that body, not literal SQL' },
    foreach_array_binds: { third: FOREACH, ...ONLY_B,
      what: 'foreach v_sig in array array[B] binds the read: B is touched, A is not' },
    rebound_variable_is_unread: { third: REBOUND, ...BOTH,
      what: 'a foreach over A, then `for v_sig, v_x in …` rebinds v_sig before the patch read: the read is unbound (raw verdict: both), never A by the older loop' },
  };
  for (const [id, c] of Object.entries(NAMING)) {
    const t = await sweep(new Map(filesOf(c.third)), undefined, c.plant || {});
    const ga = filesFor(t, A), gb = filesFor(t, B);
    if (t.has(A) && t.has(B) && ga.join('|') === c.a.join('|') && gb.join('|') === c.b.join('|')) console.log(`  ok  ${id.padEnd(32)} A ${JSON.stringify(ga)}, B ${JSON.stringify(gb)}`);
    else {
      console.error(`  ✗  ${id} — A tracked ${t.has(A)} ${JSON.stringify(ga)} (want ${JSON.stringify(c.a)}), B tracked ${t.has(B)} ${JSON.stringify(gb)} (want ${JSON.stringify(c.b)})\n     ${c.what}`);
      process.exitCode = 1; bad += 1;
    }
  }
  /* the census on a graded sweep (planted), over a patcher the reader cannot name (ONE_BLOCK_LOOP: an unnest loop) */
  const F3 = '9100-03-last.sql';
  const CENSUS = {
    census_undeclared_unread_is_red: { third: ONE_BLOCK_LOOP, census: {}, harness: 'the reader cannot name what it installs',
      what: 'a patcher the reader cannot name, undeclared: the sweep stops and names the file, never credits what it mentions' },
    census_declared_credits_its_targets: { third: ONE_BLOCK_LOOP, census: { [F3]: { patches: [B], why: 'planted' } }, ...ONLY_B,
      what: 'declared with its target B: B is touched, A (named in its existence check) is not' },
    census_star_is_the_old_reading: { third: ONE_BLOCK_LOOP, census: { [F3]: { patches: '*', why: 'planted' } }, ...BOTH,
      what: 'declared `*` (targets computed at apply time): every body it reads is credited, as before, by a written decision' },
    census_stale_declaration_is_red: { third: SPLICE_B, census: { [F3]: { patches: [B], why: 'planted' } }, harness: 'remove the declaration',
      what: 'a file the reader names in full needs no declaration: a leftover one is red, so the census only shrinks' },
    census_wrong_target_is_red: { third: ONE_BLOCK_LOOP, census: { [F3]: { patches: ['hr_selftest_never_read'], why: 'planted' } }, harness: 'a body the file never reads',
      what: 'a declared target the file never reads is a typo or a stale list: red' },
  };
  for (const [id, c] of Object.entries(CENSUS)) {
    let t = null, msg = null;
    try { t = await sweep(new Map(filesOf(c.third)), undefined, { census: c.census }); } catch (e) { if (!e.harness) throw e; msg = String(e.message); }
    if (c.harness) {
      if (msg && msg.includes(c.harness)) console.log(`  ok  ${id.padEnd(32)} HARNESS: …${c.harness}`);
      else { console.error(`  ✗  ${id} — expected a harness error naming "${c.harness}", got ${msg ? msg.split('\n')[1] : 'none'}\n     ${c.what}`); process.exitCode = 1; bad += 1; }
      continue;
    }
    const ga = t ? filesFor(t, A) : null, gb = t ? filesFor(t, B) : null;
    if (t && ga.join('|') === c.a.join('|') && gb.join('|') === c.b.join('|')) console.log(`  ok  ${id.padEnd(32)} A ${JSON.stringify(ga)}, B ${JSON.stringify(gb)}`);
    else { console.error(`  ✗  ${id} — ${msg ? `HARNESS ${msg.split('\n')[1]}` : `A ${JSON.stringify(ga)} (want ${JSON.stringify(c.a)}), B ${JSON.stringify(gb)} (want ${JSON.stringify(c.b)})`}\n     ${c.what}`); process.exitCode = 1; bad += 1; }
  }
  const NAMING_HONESTY = [
    ['honesty_census_named_only_silent', ONE_BLOCK_LOOP, { census: { [F3]: { patches: [B], why: 'planted' } } }, []],
    ['honesty_census_declared_target_red', ONE_BLOCK_LOOP, { census: { [F3]: { patches: [A], why: 'planted' } } }, [`stale-staged ${F3}`]],
    ['honesty_comment_anchor_silent', COMMENT_ANCHOR, false, []],
    ['honesty_planted_line_reader_red', COMMENT_ANCHOR, { lineComments: true }, [`stale-staged ${F3}`]],
  ];
  for (const [id, third, plant, want] of NAMING_HONESTY) {
    const got = await verdict(third, plant);
    if (got.join('|') === want.join('|')) console.log(`  ok  ${id.padEnd(32)} ${got.join(', ') || 'no finding'}`);
    else { console.error(`  ✗  ${id} — apply-order-honesty said ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); process.exitCode = 1; bad += 1; }
  }
  /* the REAL 1129: graded alone, its note STAGED, production carrying every body the chain builds. The comment-ended anchor 1129 was
     caught on (hr_bank_move_many's `  -- THE STACKS, in list order,$a$,`) left the file when that body was restated whole (lane/set-reds-1205a,
     tests/patch-chain-guard.mjs PATCH-3), so the line reader's control is read on the REAL file that still carries the shape,
     1121-press-key-first.sql (`  -- ROUTING READ, unlocked$a$,`, `  -- ONE token$a$,`): the case bites on real text, and 1129 is still
     graded right (what it names untouched, what it makes touched, its patched bodies red against a moved production). */
  const R1129 = '1129-press-keys-hold.sql', R1121 = '1121-press-key-first.sql';
  const REAL_NAMING = [];
  {
    const readReal = async (f) => {
      const text = await readFile(join(MIGDIR, f), 'utf8'), src = new Map([[f, text]]);
      return { text, now: await sweep(src, undefined, { census: {} }), was: await sweep(src, undefined, { lineComments: true }) };
    };
    const P = await readReal(R1129), Q = await readReal(R1121);
    const fp = (t, n) => (t.has(n) ? filesFor(t, n) : null);
    const NAMED = ['hr_intent_replay', 'hr_note_rejection', 'hr_social_name', 'hr_social_resolve'];
    const MADE = ['hr_bank_move', 'hr_bank_move_many', 'hr_offer_send'];
    /* 1121 names the detector (its §4 reads it) and makes these; the line reader credits the detector to it */
    const Q_NAMED = ['hr_assert_grant_hygiene'];
    const Q_MADE = ['hr_bank_move', 'hr_bank_move_many', 'hr_clan_found', 'hr_farm_harvest', 'hr_offer_decline', 'hr_offer_send', 'hr_press_decided'];
    const SHAPE = /^[ \t]*--[^\n]*\$a\$,[ \t]*\r?$/m;   // a splice anchor that ends on a body comment line, inside its dollar quote
    const md5 = 'e'.repeat(32);
    const keys = (f, t, n) => classify({ order: [f], _order_notes: { [f]: 'STAGED, NOT APPLIED (planted).' } },
      { functions: [{ sig: `${n}(planted)`, name: n, touched_by: fp(t, n) || [], live: { md5 }, replay: { md5 } }] }).findings.map((x) => x.key);
    const RED = `stale-staged ${R1129}`, Q_RED = `stale-staged ${R1121}`;
    REAL_NAMING.push(
      ['real_1129_named_is_not_touched', NAMED.every((n) => fp(P.now, n) !== null && !fp(P.now, n).length)
        && MADE.every((n) => (fp(P.now, n) || []).includes(R1129)),
        `${NAMED.map((n) => `${n} ${JSON.stringify(fp(P.now, n))}`).join(', ')}; ${MADE.map((n) => `${n} ${JSON.stringify(fp(P.now, n))}`).join(', ')}`],
      ['real_1129_honesty_named_silent', NAMED.every((n) => !keys(R1129, P.now, n).length),
        NAMED.map((n) => `${n}: ${JSON.stringify(keys(R1129, P.now, n))}`).join(', ')],
      ['real_1129_honesty_patched_red', ['hr_bank_move', 'hr_offer_send'].every((n) => keys(R1129, P.now, n).join() === RED),
        ['hr_bank_move', 'hr_offer_send'].map((n) => `${n}: ${JSON.stringify(keys(R1129, P.now, n))}`).join(', ')],
      ['real_1121_comment_anchor_bites', SHAPE.test(Q.text)
        && Q_NAMED.every((n) => fp(Q.now, n) !== null && !fp(Q.now, n).length && (fp(Q.was, n) || []).includes(R1121))
        && Q_MADE.every((n) => (fp(Q.now, n) || []).includes(R1121)),
        `shape ${SHAPE.test(Q.text)}; ${Q_NAMED.map((n) => `${n} ${JSON.stringify(fp(Q.now, n))} (line reader ${JSON.stringify(fp(Q.was, n))})`).join(', ')}; `
        + `${Q_MADE.filter((n) => !(fp(Q.now, n) || []).includes(R1121)).map((n) => `${n} untouched`).join(', ') || 'every made body touched'}`],
      ['real_1121_honesty_named_silent', Q_NAMED.every((n) => !keys(R1121, Q.now, n).length && keys(R1121, Q.was, n).join() === Q_RED),
        Q_NAMED.map((n) => `${n}: ${JSON.stringify(keys(R1121, Q.now, n))} (line reader ${JSON.stringify(keys(R1121, Q.was, n))})`).join(', ')],
    );
    /* the REAL chain is graded by UNREAD_PATCHERS: one execute the reader cannot follow, planted in 1129, stops the sweep */
    const PUT = '    execute replace(v_def, v_r.find, v_r.repl);\n';
    let msg = null;
    try { await sweep(undefined, new Map([[R1129, [[PUT, `${PUT}    execute v_unread_probe;\n`]]]])); } catch (e) { if (!e.harness) throw e; msg = String(e.message); }
    REAL_NAMING.push(['real_chain_is_graded', !!msg && msg.includes(`${R1129}: the reader cannot name what it installs`),
      msg ? `HARNESS: ${msg.split('\n')[1].trim().slice(0, 110)}` : 'the real chain swept an undeclared unread patcher silently']);
  }
  for (const [id, ok, said] of REAL_NAMING) {
    if (ok) console.log(`  ok  ${id.padEnd(36)} ${said}`);
    else { console.error(`  ✗  ${id} — ${said}`); process.exitCode = 1; bad += 1; }
  }

  /* ── AN AGGREGATE IS MEASURED (2026-11-21, hr_ledger_meta_fold) ─────────────
     On a bare PGlite, bodyQuery() itself: an aggregate has a row (the measurement before this fix read prokind f/p and
     had none, so the swept name stayed untracked forever: the planted old query is red here), and its hash moves with
     its INITCOND and with its STEP function's body, so a changed aggregate is caught as drift once baselined. */
  {
    const { PGlite } = await import('@electric-sql/pglite');
    const pg = new PGlite();
    const md5Of = async (q) => ((await pg.query(q)).rows.find((r) => String(r.sig).startsWith('hr_selagg(')) || {}).body_md5 || null;
    try {
      await pg.exec(`create function public.hr_selagg_step(a jsonb, b jsonb) returns jsonb language sql immutable as $s$ select a || b $s$;
                     create aggregate public.hr_selagg(jsonb) (sfunc = public.hr_selagg_step, stype = jsonb, initcond = '{}');`);
      const OLD = bodyQuery().replace("p.prokind in ('f', 'p', 'a')", "p.prokind in ('f', 'p')");
      const m0 = await md5Of(bodyQuery()); const mOld = await md5Of(OLD);
      await pg.exec(`create or replace aggregate public.hr_selagg(jsonb) (sfunc = public.hr_selagg_step, stype = jsonb, initcond = '{"x": 1}');`);
      const m1 = await md5Of(bodyQuery());
      await pg.exec('create or replace function public.hr_selagg_step(a jsonb, b jsonb) returns jsonb language sql immutable as $s$ select b || a $s$;');
      const m2 = await md5Of(bodyQuery());
      for (const [id, ok, said] of [
        ['aggregate_is_measured', m0 !== null && mOld === null, `a row (md5 ${m0}); the f/p-only query planted back: ${mOld === null ? 'no row (the old blind spot)' : 'a row?'}`],
        ['aggregate_initcond_moves', m1 !== null && m1 !== m0, `initcond edited: ${m0} -> ${m1}`],
        ['aggregate_step_moves', m2 !== null && m2 !== m1, `step function edited: ${m1} -> ${m2}`],
      ]) {
        if (ok) console.log(`  ok  ${id.padEnd(32)} ${said}`);
        else { console.error(`  ✗  ${id} — ${said}`); process.exitCode = 1; bad += 1; }
      }
    } finally { await pg.close(); }
  }

  for (const [id, c] of Object.entries(cases)) {
    const b = c.base ? c.base() : base;
    const nm = c.names ? [...c.names()] : derived;
    const dm = c.dropped ? c.dropped() : gone;
    let got = [];
    let harnessMsg = null;
    try {
      const rows = c.rows();
      if (c.side === 'live') { censusOk(rows, 'planted'); got = classifyLive(rows, b, dm).findings; }
      else got = classifyReplay(rows, b, nm, dm, only).findings;
    } catch (e) {
      if (!e.harness) throw e;
      harnessMsg = String(e.message);
    }

    if (c.harnessExpected) {
      if (harnessMsg && harnessMsg.includes(c.expect)) {
        console.log(`  ok  ${id.padEnd(26)} HARNESS: ${harnessMsg.split('\n')[0].slice(0, 96)}`);
      } else {
        console.error(`  ✗  ${id} — expected a HARNESS error matching /${c.expect}/, got `
          + `${harnessMsg ? 'a different harness error' : `${got.length} finding(s)`}\n     ${c.what}`);
        bad += 1;
      }
      continue;
    }
    if (harnessMsg) {
      console.error(`  ✗  ${id} — UNEXPECTED HARNESS ERROR: ${harnessMsg.split('\n')[0]}\n     ${c.what}`);
      bad += 1; continue;
    }
    /* An expectNone case asserts SILENCE, which is only meaningful because the
       clean floor above proved the same inputs are otherwise quiet. */
    if (c.expectNone) {
      if (!got.length) console.log(`  ok  ${id.padEnd(26)} no finding, as required`);
      else {
        console.error(`  ✗  ${id} — expected NO finding; got: ${got.map((f) => f.key).join(', ')}\n     ${c.what}`);
        bad += 1;
      }
      continue;
    }
    const hit = got.find((f) => f.key === c.expect);
    if (hit) console.log(`  ok  ${id.padEnd(26)} ${hit.key}`);
    else {
      console.error(`  ✗  ${id} — expected a finding keyed "${c.expect}"; got: `
        + `${got.map((f) => f.key).join(', ') || '(nothing)'}\n     ${c.what}`);
      bad += 1;
    }
  }
  if (bad) {
    console.error(`\n${bad} planted defect(s) were not caught by the assertion written for them.`);
    process.exit(1);
  }
  console.log(`\nall ${Object.keys(cases).length + Object.keys(SHAPES).length + Object.keys(ONCE).length
    + Object.keys(CHAINS).length + Object.keys(ABSENCE).length + Object.keys(ATTRIB).length + 1 + 3
    + Object.keys(KEEP).length + 1 + 3 + REAL_KEEP.length
    + Object.keys(VALUES_CASES).length + 1 + VALUES_HONESTY.length + REAL_VALUES.length
    + Object.keys(NAMING).length + Object.keys(CENSUS).length + NAMING_HONESTY.length + REAL_NAMING.length} planted defects caught by their NAMED assertion`);
}

// ── --mutate: the same proof, against the REAL migration text ──────────────
// The selftest above proves the CLASSIFIER sees failure. This proves the whole
// pipeline does: plant a real defect in a real migration, replay it, and require
// the replay arm to report it. Each case costs one full chain replay.
const MUTATIONS = {
  /* ⚠ THIS MUTATION IS A COMMENT ON PURPOSE, AND THAT IS THE WHOLE POINT.
     The first version of it retuned the boss renown weight — and the migration's
     OWN §3 gate caught it before the replay finished, so the case proved nothing
     about THIS guard (the harness said so rather than scoring it, which is the
     behaviour Build 2 of this branch exists to install). A comment edited into a
     body after that body was applied passes every behavioural gate in the repo
     and is INVISIBLE to schema-drift (signatures only), to the migration hash
     pins (they fire at apply time) and to every behavioural suite. It is also
     exactly the shape of all seven divergences this baseline records. This guard
     is the only thing in the repository that can see it. */
  comment_edited_after_apply: {
    // FINAL BODY, PINNED BY NONE: hr_tick_cron_note (the world tick's cron journal) — three restatements, last
    // 2026-09-28-tick-harvest-off-rpc-surface.sql §3, and no file reads its prosrc (sweep rules restate,chain; no pin).
    // NOT hr_lb_skills (its home until 2026-12-03): 1079-one-town-work-cut.sql md5-pins its pre-image, and NOT
    // hr_renown_of (until 2027-02-10): 2027-02-10-settle-plan-cache.generated.sql pins it, so a plant there stops
    // the chain replaying (a pin's catch, not this guard's). A later file that pins or restates hr_tick_cron_note
    // must move this plant again.
    file: '2026-09-28-tick-harvest-off-rpc-surface.sql',
    what: 'a comment is edited into hr_tick_cron_note AFTER the file was applied, so the repo stops '
        + 'describing the body production actually runs. Behaviour is unchanged, so every other '
        + 'guard in this repo stays green',
    expect: 'replay hr_tick_cron_note(p_outcome text, p_ms integer, p_rostered integer, p_eff integer, p_detail jsonb)',
    find: '  values (p_outcome, coalesce(p_ms, 0), coalesce(p_rostered, 0), p_eff, v_detail);\nend $$;',
    repl: '  values (p_outcome, coalesce(p_ms, 0), coalesce(p_rostered, 0), p_eff, v_detail);  -- [edited after apply]\nend $$;',
  },
  gate_bucket_added: {
    // FINAL BODY: hr_rpc_gate's last author is 2026-10-25-character-sheet.sql §2a
    // (a whole restatement md5-pinned to the 2026-10-21-hunt-sessions.sql body,
    // so a plant in any EARLIER file trips that pin and the chain stops
    // replaying — measured 2026-10-19). The plant rides the restatement: one
    // extra bucket line. The next author of hr_rpc_gate must move this plant again.
    file: '2026-10-25-character-sheet.sql',
    what: 'a rate bucket is edited into hr_rpc_gate in the repo — the b487 root-cause class, and '
        + 'a body EVERY client-callable RPC passes through',
    expect: 'replay hr_rpc_gate(p_bucket text)',
    find: "    when 'hunt_read' then v_limit := 60;\n",
    repl: "    when 'hunt_read' then v_limit := 60;\n    when 'hr_mut_bucket' then v_limit := 9999;\n",
  },
  /* 2027-01-15: the applied hr_social_resolve fix (ONE restatement, a literal-oid md5(prosrc) pin) was invisible:
     214 tracked names did not include it. Before rule `restate`, neither key appears: a body tracked by `restate`
     ALONE has no other rule to drift from, and a body created once is derived by nothing.
     The plant needs a body rule `restate` tracks and NOTHING else (`only`, checked before the replay): 2027-01-17-
     social-pass.sql §0 now md5-pins hr_social_resolve, so it is `pin`-tracked too and a plant there is refused at
     replay by that pin (v0.2.44 run 40131714242), which proves nothing about this rule. hr_market_rules is restated
     by one file (2027-01-12-market-account.sql) and pinned by none; when a later file pins it, `only` names it. */
  restated_once_untracked: {
    /* hr_chat_epoch_forward (the chat history epoch's forward-only trigger, one file names it), not hr_market_browse
       (its home until 2026-12-03: 1092-market-reserved.sql restates and pins it) nor hr_market_rules / hr_market_mine
       (later files md5-PIN both, rules restate + pin): this rule's catch must be planted on a body restateOnlyOf() still names. */
    file: '2026-11-19-chat-stream-safe.sql',
    only: 'hr_chat_epoch_forward',
    what: 'a comment is edited into hr_chat_epoch_forward (restated by ONE migration, pinned by none) after it was '
        + 'applied, and a new body is created once and never pinned: both are bodies production is believed to carry',
    expect: ['replay hr_chat_epoch_forward()', 'untracked hr_mut_restated_once'],
    find: '  return new;\nend $$;\nrevoke execute on function public.hr_chat_epoch_forward() from public, anon, authenticated, service_role;\n',
    repl: '  return new;  -- [edited after apply]\nend $$;\nrevoke execute on function public.hr_chat_epoch_forward() from public, anon, authenticated, service_role;\n'
        + 'create or replace function public.hr_mut_restated_once(p_slot integer) returns integer language sql stable as $m$ select p_slot $m$;\n'
        + 'revoke execute on function public.hr_mut_restated_once(integer) from public, anon, authenticated, service_role;\n',
  },
  /* 2026-11-14, rule `catalog`: clan_feast_call__ungated was made by a RENAME (2026-08-11-authenticated-surface-
     lockdown.sql, the A9 gate), so no file wrote it under its own name, the sweep never derived it, and the name
     filter the measurement then had kept it out of both hashes: its drift was measured by nobody. The plant makes a
     body the same way. The source name is restated once and never built at the chain end (rule `restate` skips
     it), so `untracked hr_mut_renamed_twin` can only come from the catalogue. Anchored after hr_market_browse's body in
     2027-01-12: it only plants beside that body, so a later pin of hr_market_browse does not move this case. */
  renamed_body_untracked: {
    file: '2027-01-12-market-account.sql',
    what: 'a migration makes a body by `alter function … rename to`, the A9 idiom that hid clan_feast_call__ungated: '
        + 'no file writes the new name, so only the replayed catalogue can track it',
    expect: 'untracked hr_mut_renamed_twin',
    find: "  return jsonb_build_object('ok', true, 'items', v_items, 'next', v_next, 'rules', public.hr_market_rules());\nend $$;\n",
    repl: "  return jsonb_build_object('ok', true, 'items', v_items, 'next', v_next, 'rules', public.hr_market_rules());\nend $$;\n"
        + 'create or replace function public.hr_mut_renamed_src(p_slot integer) returns integer language sql stable as $m$ select p_slot $m$;\n'
        + 'alter function public.hr_mut_renamed_src(integer) rename to hr_mut_renamed_twin;\n'
        + 'revoke execute on function public.hr_mut_renamed_twin(integer) from public, anon, authenticated, service_role;\n',
  },
  /* absenceLiterals, end to end (lane/fix135-drift-absent): 2027-04-24-tower-climb.sql asserts hr_tower_starts GONE and
     the sweep no longer takes that literal, so a LATER file that builds the name anyway must still go red. Built by a
     rename (no file writes the name, rule `restate` cannot derive it), so the catch can only be the measurement's. */
  absent_asserted_but_built: {
    file: '2027-04-30-tower-board.sql',
    what: 'a file after tower-climb builds the hr_tower_starts that tower-climb asserts gone, by a rename the text rules '
        + 'cannot read: the chain END carries a body nobody is watching',
    expect: 'untracked hr_tower_starts',
    find: "-- 2027-04-30-tower-board.sql — THE BURNING TOWER'S BOARD",
    repl: 'create or replace function public.hr_mut_tower_src(p_user uuid, p_slot integer) returns integer language sql stable as $m$ select p_slot $m$;\n'
        + 'alter function public.hr_mut_tower_src(uuid, integer) rename to hr_tower_starts;\n'
        + 'revoke execute on function public.hr_tower_starts(uuid, integer) from public, anon, authenticated, service_role;\n'
        + "-- 2027-04-30-tower-board.sql — THE BURNING TOWER'S BOARD",
  },
  /* 2026-11-21: an AGGREGATE the chain builds (1047-hourly-journal.sql made the first). The measurement read prokind f/p
     only, so an aggregate no text rule derives was measured by nobody and reported by nothing: SILENT before the fix,
     `untracked` after it (rule `catalog`). Planted beside 1047's own aggregate, on its step function. */
  aggregate_built_untracked: {
    file: '1047-hourly-journal.sql',
    what: 'a migration builds an aggregate (no `create or replace function`, so no text rule names it): only the '
        + 'measured catalogue can track it, and an aggregate was outside the measurement',
    expect: 'untracked hr_mut_agg',
    find: "create or replace aggregate public.hr_ledger_meta_fold(jsonb, jsonb) (sfunc = public.hr_ledger_meta_fold_step, stype = jsonb, initcond = '{}');\n",
    repl: "create or replace aggregate public.hr_ledger_meta_fold(jsonb, jsonb) (sfunc = public.hr_ledger_meta_fold_step, stype = jsonb, initcond = '{}');\n"
        + "create aggregate public.hr_mut_agg(jsonb, jsonb) (sfunc = public.hr_ledger_meta_fold_step, stype = jsonb, initcond = '{\"m\": 1}');\n"
        + 'revoke execute on function public.hr_mut_agg(jsonb, jsonb) from public;\n',
  },
  new_overload_authored: {
    file: '2026-09-02-renown-kill-faucet.sql',
    what: 'a migration grows an OVERLOAD of a hash-pinned function. Every hash pin in this repo '
        + 'names an exact signature and is structurally blind to it',
    expect: 'replay-extra hr_renown_of(p_user uuid, p_slot integer, p_scale numeric)',
    find: '-- ── 0a. ',
    repl: 'create or replace function public.hr_renown_of(p_user uuid, p_slot int, p_scale numeric)\n'
        + 'returns bigint language sql stable as $ovl$ select 0::bigint $ovl$;\n\n-- ── 0a. ',
  },
};

async function mutate() {
  const base = await loadBaseline();
  let slipped = 0;
  for (const [id, m] of Object.entries(MUTATIONS)) {
    /* LF, always. bootReplay normalises the migration it reads; .gitattributes
       pins supabase/migrations/** to eol=lf but NOT tests/**, so on a CRLF
       checkout an anchor authored here as a multi-line template would match
       nothing and every mutation would fail to plant. No-op on LF. */
    const lf = (s) => s.replace(/\r\n/g, '\n');
    const patches = new Map([[m.file, [[lf(m.find), lf(m.repl)]]]]);
    let got = [];
    try {
      /* The sweep reads the SAME mutated text the replay builds, so a planted body is derived like a real one. */
      const trackedNow = await sweep(undefined, patches);
      if (m.only && !restateOnlyOf(trackedNow).has(m.only)) {
        console.error(`  ✗  ${id} — ${m.only} is no longer tracked by rule \`restate\` alone (rules: `
          + `${[...((trackedNow.get(m.only) || {}).rules || [])].join(', ') || 'none'}), so a catch would not be this rule's.\n`
          + '     Re-plant on a body restateOnlyOf() names (one restatement, no later pin).');
        slipped += 1; continue;
      }
      const { rows } = await measureReplay(patches);
      got = classifyReplay(rows, base, [...trackedNow.keys()], droppedIn(trackedNow), restateOnlyOf(trackedNow)).findings;
    } catch (e) {
      if (e.harness && !e.replay) { console.error(`HARNESS  ${id}: ${e.message}`); process.exit(2); }
      // A file that stops APPLYING is a catch too, but not the one written down.
      console.error(`  ✗  ${id} — the mutated chain failed to REPLAY (${String(e.message).split('\n')[1] || e.message}).\n`
        + `     Expected the guard to report "${m.expect}". A replay failure is a different\n`
        + '     guard catching it, and proves nothing about this one.');
      slipped += 1; continue;
    }
    /* `expect` may name several keys (one replay, several plants): every one must be reported. */
    const want = [].concat(m.expect);
    const miss = want.filter((k) => !got.some((f) => f.key === k));
    if (!miss.length) console.log(`  ok  ${id.padEnd(24)} ${want.join(' + ')}\n       ${m.what}`);
    else {
      console.error(`  ✗  ${id} — expected "${miss.join('", "')}"; got: ${got.map((f) => f.key).join(', ') || '(nothing)'}\n       ${m.what}`);
      slipped += 1;
    }
  }
  if (slipped) { console.error(`\n${slipped} planted defect(s) slipped past the guard.`); process.exit(1); }
  console.log(`\nall ${Object.keys(MUTATIONS).length} defects planted in the real migration text were caught`);
}

// ════════════════════════════════════════════════════════════════════════
// --write: re-seed the baseline. A DELIBERATE ACT — the diff is the record.
// ════════════════════════════════════════════════════════════════════════
async function write() {
  let prev = { functions: [] };
  try { prev = JSON.parse(await readFile(BASELINE, 'utf8')); } catch { /* first run */ }
  const prevBy = new Map(prev.functions.map((e) => [e.sig, e]));
  const tracked = await sweep();

  const { rows: repRows } = await measureReplay();
  censusOk(repRows, 'replay');
  const rep = asMap(repRows);

  let live = null;
  if (!argv.includes('--no-live')) {
    const liveRows = readRows(await fetchLive(bodyQuery()));
    censusOk(liveRows, 'live');
    live = asMap(liveRows);
  }
  /* the tracked names: every rule's, plus every body either side carries (rule `catalog`) */
  const names = [...new Set([...tracked.keys(), ...[...rep.keys(), ...(live ? live.keys() : [])].map((s) => s.split('(')[0])])];

  const today = new Date().toISOString().slice(0, 10);
  const sigs = new Set([...rep.keys(), ...(live ? live.keys() : [])]);
  const functions = [];
  const moved = [];
  for (const sig of [...sigs].sort()) {
    const name = sig.split('(')[0];
    const r = rep.get(sig);
    const p = live ? live.get(sig) : (prevBy.get(sig) || {}).live;
    const old = prevBy.get(sig);
    const t = tracked.get(name) || { rules: new Set(['catalog']), files: new Set() };
    const liveBlock = live
      ? (p ? { md5: p.body_md5, norm_len: p.norm_len, measured: today, source: 'measured-live', ...(p.mojibake ? { mojibake: true } : {}) } : null)
      : (old ? old.live : null);
    if (old && liveBlock && old.live && old.live.md5 !== liveBlock.md5) moved.push(`${sig}  live ${old.live.md5} -> ${liveBlock.md5}`);
    if (old && r && old.replay.md5 !== r.body_md5) moved.push(`${sig}  replay ${old.replay.md5} -> ${r.body_md5}`);
    const entry = {
      sig,
      name,
      tracked_by: [...t.rules].sort(),
      touched_by: [...t.files].sort(),
      live: liveBlock,
      replay: r ? { md5: r.body_md5, norm_len: r.norm_len, source: 'computed-from-replay' } : null,
    };
    const agree = !!(entry.live && entry.replay && entry.live.md5 === entry.replay.md5);
    entry.agree = agree;
    if (!agree) {
      const carry = old && old.why && old.live && entry.live && old.live.md5 === entry.live.md5
        && old.replay && entry.replay && old.replay.md5 === entry.replay.md5 ? old.why : null;
      entry.why = carry || `REVIEW ${today}: live and replay disagree and nobody has said why. `
        + 'Strip comments from both bodies and diff them; write what actually differs here. '
        + 'The guard is RED until this sentence is real.';
    }
    functions.push(entry);
  }

  const out = {
    _readme: [
      'WHAT THE REPO BELIEVES IS DEPLOYED, as a measured fact rather than as prose.',
      'One entry per function whose live body this repo has an opinion about — every',
      'body a migration in the apply order creates or replaces, every hash-pinned /',
      'programmatically-patched body (derived by sweep() in tests/live-hash-drift.mjs),',
      'the program floor, and every other public function either side carries (rule',
      '`catalog`: a rename, a schema.sql body). `live` is what production ACTUALLY had when it was last',
      'measured; `replay` is what supabase/schema.sql + supabase/migrations/**',
      'rebuild to. Both hashes are',
      "  md5(regexp_replace(pg_get_functiondef(oid), '[[:space:]]+', ' ', 'g'))",
      "computed IN SQL on each side — POSIX class, never '\\s+' (the two runtimes",
      'disagree about backslash classes; measured 2026-08-29).',
      '',
      'THIS FILE IS THE DEPLOYMENT RECORD. Its diff is how a reviewer sees that a',
      'body on production moved. Regenerate ONLY with --live --write, and only when',
      'the change was intended. Never edit a hash by hand to make a build green —',
      'a red hash is the check working.',
    ],
    generated: new Date().toISOString().slice(0, 10),
    project: PROJECT,
    postgres: { production: '17.x', replay: 'PGlite (PG18) — see tests/schema-replay.mjs' },
    normalisation: "md5(regexp_replace(pg_get_functiondef(oid), '[[:space:]]+', ' ', 'g'))",
    live_measured: live ? new Date().toISOString().slice(0, 10) : (prev.live_measured || null),
    functions,
  };
  /* --out <file>: the same record written elsewhere, so an agent can show what --live --write WOULD
     record (the baseline itself is Coordinator-only, CLAUDE.md §2). */
  const outAt = argv.indexOf('--out');
  const target = outAt !== -1 && argv[outAt + 1] ? argv[outAt + 1] : BASELINE;
  await writeFile(target, `${JSON.stringify(out, null, 1)}\n`);
  console.log(`${target === BASELINE ? 'baseline' : `preview (NOT the baseline) at ${target}`} written: `
    + `${functions.length} entries over ${names.length} tracked names`);
  console.log(`  agree live==replay: ${functions.filter((e) => e.agree).length}`);
  console.log(`  divergent:          ${functions.filter((e) => !e.agree).length}`);
  console.log(`  absent on prod:     ${functions.filter((e) => !e.live).length}`);
  if (moved.length) {
    console.log('\n⚠ HASHES MOVED SINCE THE LAST BASELINE — every one of these is a deploy or a');
    console.log('  repo edit, and each needs a reason in the commit message:');
    for (const m of moved) console.log(`    ${m}`);
  }
}

// ════════════════════════════════════════════════════════════════════════
function report(findings, label) {
  for (const f of findings) console.error(`  ${label} ${f.key}\n      ${f.detail}`);
}

async function main() {
  if (argv.includes('--list')) {
    const tracked = await sweep();
    console.log(`${tracked.size} tracked function names:\n`);
    for (const [n, t] of [...tracked].sort()) {
      console.log(`${n.padEnd(34)} ${[...t.rules].sort().join('+')}`
        + (t.dropped ? `  [DROPPED by ${t.dropped} — no baseline entry expected]` : ''));
    }
    console.log('\nrules (the names above are the TEXT rules; `catalog` adds every other body the replay builds):');
    for (const [k, v] of Object.entries(RULES)) console.log(`  ${k.padEnd(7)} ${v}`);
    console.log(`  ${'drop'.padEnd(7)} ${RULES_DROP}`);
    return;
  }
  const cdAt = argv.indexOf('--codediff');
  if (cdAt !== -1) { await codeDiff(argv[cdAt + 1] && !argv[cdAt + 1].startsWith('--') ? argv[cdAt + 1] : null); return; }
  if (argv.includes('--selftest')) { await selftest(); return; }
  if (argv.includes('--mutate')) { await mutate(); return; }
  if (argv.includes('--write')) { await write(); return; }

  if (argv.includes('--live-sql')) {
    console.log(bodyQuery());
    return;
  }

  const cmpAt = argv.indexOf('--live-compare');
  if (cmpAt !== -1 || argv.includes('--live')) {
    const base = await loadBaseline();
    const trackedLive = await sweep();
    let rows;
    if (cmpAt !== -1) {
      const file = argv[cmpAt + 1];
      if (!file) throw harness('--live-compare needs the JSON produced by running --live-sql on production');
      rows = readRows(JSON.parse(await readFile(file, 'utf8')));
    } else {
      rows = readRows(await fetchLive(bodyQuery()));
    }
    censusOk(rows, 'live');
    const { findings, checked } = classifyLive(rows, base, droppedIn(trackedLive));
    console.log(`live-hash-drift: ${checked} tracked bodies compared against production `
      + `(baseline measured ${base.live_measured}).`);
    if (!findings.length) {
      console.log('OK — every tracked production body is the one this repo believes is deployed.');
      return;
    }
    report(findings, 'RED ');
    console.error(`\n${findings.length} divergence(s) between production and the repo's recorded belief.`);
    console.error('This is the check working. Diff the body, decide which side is right, then');
    console.error('re-measure with  node tests/live-hash-drift.mjs --live --write  so the');
    console.error('baseline diff records the deploy. Do not edit a hash to make this pass.');
    process.exit(1);
  }

  // ── the credential-free half (CI) ────────────────────────────────────────
  const base = await loadBaseline();
  const tracked = await sweep();
  const derived = [...tracked.keys()];
  const gone = droppedIn(tracked);
  const { rows, ms } = await measureReplay();
  censusOk(rows, 'replay');
  const { findings } = classifyReplay(rows, base, derived, gone, restateOnlyOf(tracked));

  const built = new Set(rows.filter((r) => r.sig !== '__census__').map((r) => r.sig.split('(')[0]));
  console.log(`live-hash-drift: ${derived.length} derived names + ${[...built].filter((n) => !tracked.has(n)).length} `
    + `catalog-only, ${base.functions.length} baselined bodies, replayed in ${(ms / 1000).toFixed(1)}s`);
  if (findings.length) {
    report(findings, 'RED ');
    console.error(`\n${findings.length} problem(s). The repo no longer matches its own record of`);
    console.error('what is deployed. Re-measure with --live --write if the change shipped.');
    process.exit(1);
  }
  const div = base.functions.filter((e) => !e.agree && e.live);
  const absent = base.functions.filter((e) => !e.live);
  console.log('OK — the repo chain rebuilds to every body the baseline records.');
  console.log(`  ${base.functions.length - div.length - absent.length} bodies are byte-identical live vs replay`);
  if (div.length) {
    console.log(`  ${div.length} explained divergence(s):`);
    // First sentence only — the full reason lives in the baseline, which is the
    // reviewable artefact. A CI log nobody reads is not documentation.
    for (const e of div) console.log(`    · ${e.name.padEnd(30)} ${String(e.why).replace(/^VERIFIED[^:]*:\s*/, '').split('. ')[0].slice(0, 110)}`);
  }
  if (absent.length) {
    console.log(`  ${absent.length} recorded as NOT on production:`);
    for (const e of absent) console.log(`    · ${e.sig} — ${e.why || '(no reason recorded)'}`);
  }
  if (gone.size) {
    console.log(`  ${gone.size} derived name(s) DROPPED by the chain — no baseline entry expected,`);
    console.log('  and still measured on both sides so a drop that did not take goes red:');
    for (const [n, f] of [...gone].sort()) console.log(`    · ${n.padEnd(30)} dropped by ${f}`);
  }
  const age = base.live_measured
    ? Math.round((Date.now() - Date.parse(base.live_measured)) / 86400000) : null;
  console.log(`\nproduction was last MEASURED ${base.live_measured} (${age} days ago). This run did`);
  console.log('NOT re-check it — a credential-free replay cannot see a live body. Before any');
  console.log('migration, restore or cutover step, run:  node tests/live-hash-drift.mjs --live');
  if (age !== null && age > 14) {
    console.log('\n  ⚠ That measurement is over 14 days old. A stale measurement is not a pass.');
  }
}

if (isMain(import.meta.url)) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(e.harness ? 2 : 1);
  });
}
