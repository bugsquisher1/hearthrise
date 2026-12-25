// ════════════════════════════════════════════════════════════════════════
// tests/_pglite-clock.mjs — EVERY PGlite REPLAY SERVES now() TO THE MICROSECOND, AS PRODUCTION'S PostgreSQL 17 DOES.
//
// THE CLASS (lane/us-clock-replay, 2026-12-04). hunt_sessions keeps whole milliseconds (the hr_hunt_clock_ms trigger cuts
// entered_at, leave_at, settled_to as they are written); production's now() carries microseconds. A self-check or a door that
// compares a stored, cut time with the raw clock (`entered_at < now()`, `lands_at = now()`) is right on a millisecond clock
// and wrong on PostgreSQL 17. PGlite took its clock from the host's Date.now(), whole milliseconds, so every local replay
// (schema-drift, the tests' harness, the QA world) passed what production refused. It shipped three times and was caught
// only on GitHub's PostgreSQL 17 job and the midnight replays: 1120-carry-on-company-home §4(d), 1129-carry-horizon
// VERIFY(d), 1132-storage-share §4(c).
//
// THE MECHANISM. PGlite's wasm reads wall time through ONE import, env.emscripten_date_now (emscripten's `() => Date.now()`).
// MEASURED 2026-12-04 on PGlite 0.5.16: now(), clock_timestamp(), current_timestamp and statement_timestamp() all follow it
// to the microsecond; the WASI clock_time_get import does not reach them. So this module wraps that one import, at the
// moment the wasm is instantiated, to read the host clock and then REPLAY_US microseconds more. Nothing else moves:
// Date.now() in JavaScript stays whole milliseconds, exactly as the edge engine's does on Deno, so the pair a test sees
// (a whole-ms JS engine, a microsecond database) is production's pair. A clock shim that moves Date.now (the midnight
// replay's, a day skip's, a test's shift) still drives the database: the wrapper reads Date.now() on every call and adds.
//
// Half a microsecond more than REPLAY_US: a float ms epoch carries about 0.24 µs of rounding, and PostgreSQL truncates the
// nanoseconds, so a reading planted ON a microsecond could land one below it; centred in it, it never does.
//
// Loaded by tests/pglite-template.mjs (so by every chain replay: tests/schema-replay.mjs bootReplay, tests/pglite-chain.mjs,
// and every process that boots one, the QA world included) and by each guard that creates a PGlite of its own. The chain
// snapshot key carries clockTag() (pglite-template.mjs templateKey): a snapshot built on one clock is never restored on another.
// The standing proof is `node tests/pglite-template.mjs --verify`: the replay's clocks carry microseconds on a cold, a restored
// and an uncached boot, and HR_PGLITE_CLOCK_MUTANT=ms (the clock truncated to whole milliseconds) and =unbound (the import
// never wrapped, a PGlite that renamed it) each read whole milliseconds there and turn its arm red.
// ════════════════════════════════════════════════════════════════════════

/** How far into its millisecond every database reading sits by default (PostgreSQL 17 serves any of 0..999). */
export const REPLAY_US = 437;
/** The wasm import PGlite's wall clock is read through (emscripten). A PGlite that renames it trips --verify's clock arm. */
export const CLOCK_IMPORT = 'emscripten_date_now';

/** The wasm import PostgreSQL sets its alarm through (setitimer). PGlite makes it a plain setTimeout. */
export const ALARM_IMPORT = '_setitimer_js';

/* One state a process: two copies of this module (a worktree's and the main checkout's) share the wrapper and its offset. */
const STATE = (globalThis[Symbol.for('hearthrise.pglite-clock')] ||= { us: REPLAY_US, wrapped: 0, installed: false });

/* HR_PGLITE_CLOCK_MUTANT, the planted defects for --verify's clock arm, read at each instantiate (never set otherwise):
   'ms' truncates every reading to its whole millisecond; 'unbound' leaves the import as PGlite made it; 'held' leaves the alarm as PGlite made it. */
const mutant = () => process.env.HR_PGLITE_CLOCK_MUTANT || '';

/** The tag a snapshot key carries: two clocks never share a snapshot. */
export function clockTag() {
  const m = mutant();
  return m ? `clock-mutant-${m}` : `clock-us${STATE.us}`;
}

/** How many PGlite instances this process has given the microsecond clock (a harness can prove the wrapper engaged). */
export function wrappedCount() { return STATE.wrapped; }

/** Run fn with every database reading `n` µs into its millisecond (0: PGlite's own whole-ms clock), then restore. */
export async function withReplayMicros(n, fn) {
  if (!Number.isInteger(n) || n < 0 || n > 999) throw new Error(`withReplayMicros: ${n} is not a microsecond of a millisecond`);
  const was = STATE.us;
  STATE.us = n;
  try { return await fn(); } finally { STATE.us = was; }
}

/* A DATABASE'S ALARM NEVER HOLDS THE PROCESS OPEN (2026-12-25). PostgreSQL sets a 10 s alarm as it starts. On a busy machine the start takes longer: the alarm
   rings, sets itself again, and nothing ever takes it back, so a guard printed its last line and never ended (db-replay-11 ran out of time in three of six release
   runs: company-trades, store-step). The alarm still rings while the guard works; it is only no reason to wait. A result a guard still awaits is not this
   timer's: a statement runs to its end inside one call. */
function quietAlarm(set) {
  return (...a) => {
    const timer = globalThis.setTimeout;
    globalThis.setTimeout = (...b) => { const t = timer(...b); t?.unref?.(); return t; };
    try { return set(...a); } finally { globalThis.setTimeout = timer; }
  };
}

function withClock(imports) {
  const env = imports && imports.env;
  if (!env || typeof env[CLOCK_IMPORT] !== 'function' || mutant() === 'unbound') return imports;
  const read = env[CLOCK_IMPORT];
  const truncate = mutant() === 'ms';
  const clock = () => {
    const t = read();
    return truncate ? Math.floor(t) : t + (STATE.us + 0.5) / 1000;
  };
  const alarm = typeof env[ALARM_IMPORT] === 'function' && mutant() !== 'held' ? quietAlarm(env[ALARM_IMPORT]) : env[ALARM_IMPORT];
  const proxy = new Proxy(env, { get: (o, k) => (k === CLOCK_IMPORT ? clock : k === ALARM_IMPORT ? alarm : Reflect.get(o, k, o)) });
  STATE.wrapped++;
  return { ...imports, env: proxy };
}

/* Installed once a process, so a second copy never adds the offset twice. */
if (!STATE.installed) {
  STATE.installed = true;
  const native = WebAssembly.instantiate;
  WebAssembly.instantiate = function instantiate(source, imports, ...rest) { return native.call(this, source, withClock(imports), ...rest); };
}

/* THE READING. Each of the session's clocks, as how far into its millisecond it sits, in `reads` separate statements (outside a
   transaction each is its own; a clock shim that steps by the microsecond could land one of them on a whole millisecond, never
   all). `cut` is the class itself: a value cut to the millisecond reads before now(). */
const READ = `select (extract(microseconds from now())::bigint % 1000)::int as now,
  (extract(microseconds from clock_timestamp())::bigint % 1000)::int as clock_timestamp,
  (extract(microseconds from statement_timestamp())::bigint % 1000)::int as statement_timestamp,
  (extract(microseconds from current_timestamp)::bigint % 1000)::int as current_timestamp,
  date_trunc('milliseconds', now()) < now() as cut`;
export async function clockReading(db, reads = 3) {
  const out = [];
  for (let i = 0; i < reads; i++) out.push((await db.query(READ)).rows[0]);
  return out;
}

/** What is wrong with a reading: each clock that sat on a whole millisecond in every statement. [] = production's clock. */
export function clockProblems(readings) {
  if (!Array.isArray(readings) || !readings.length) return ['no clock reading'];
  const out = [];
  for (const k of ['now', 'clock_timestamp', 'statement_timestamp', 'current_timestamp']) {
    if (readings.every((r) => Number(r[k]) === 0)) out.push(`${k}() sits on a whole millisecond in all ${readings.length} reads`);
  }
  if (!readings.some((r) => r.cut === true)) out.push("date_trunc('milliseconds', now()) is never before now()");
  return out;
}
