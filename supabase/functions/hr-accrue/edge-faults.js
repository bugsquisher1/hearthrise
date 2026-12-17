// supabase/functions/hr-accrue/edge-faults.js — WHAT A FAILED STATEMENT MEANS, AND THE ONE LOG LINE AN UNEXPECTED ERROR WRITES
// (lane/hunt-recovery, 2026-12-17; engine audit 2026-12-17 findings 1, 2, 5 and 8).
//
// THE THREE KINDS OF DATABASE ERROR a settle can meet (postgres.js puts the SQLSTATE on `e.code`):
//   retry  the statement was cut short and its transaction rolled back, nothing of it landed, and the same statement can land
//          a moment later: a timeout (57014 statement, 55P03 lock, 25P03 idle in transaction: the engine login role's bounds,
//          1277-engine-login-timeouts.sql), a deadlock or serialization
//          (40xxx), a connection (08xxx, postgres.js CONNECTION_*, a socket's E* code), the server short of resources (53xxx)
//          or going down (57Pxx). A clean retry: never counted against the hunt.
//   skew   class 42 (a function, column, table or grant the edge expects and the database lacks): the edge and the chain are of
//          two deploys. Held like 2026-12-11-hunt-deploy-no-forfeit.sql's shape gap: never counted.
//   fault  anything else: a defect, counted against the instance (1275-hunt-engine-fault.sql).
//
// THE LOG LINE (finding 8): index.ts's two catches of an unexpected error write ONE line, `[hr-accrue] unexpected {json}`: the
//   path, the verb, the error's name, its code and a trimmed message scrubbed of anything shaped like a connection string, a
//   password, a token, an address, an email or an id. No user id is ever passed in.

/* postgres.js's own connection codes and the runtime's socket errors */
const NET_CODE = /^(CONNECT(ION)?_[A-Z_]{2,24}|E(CONNRESET|CONNREFUSED|CONNABORTED|TIMEDOUT|PIPE|HOSTUNREACH|NETUNREACH|AI_AGAIN))$/;

/** The SQLSTATE (or a connection code) an error carries, else null. */
export function dbCodeOf(e) {
  const c = e && typeof e === 'object' && e.code != null ? String(e.code) : '';
  return /^[0-9A-Z]{5}$/.test(c) || NET_CODE.test(c) ? c : null;
}

/** A transient database error (a clean retry), as its code, else null. */
export function dbRetryCode(e) {
  const c = dbCodeOf(e);
  if (!c) return null;
  return /^(08|40|53|57)[0-9A-Z]{3}$/.test(c) || c === '55P03' || c === '25P03' || NET_CODE.test(c) ? c : null;
}

/** A deploy-skew error (class 42), as its code, else null. */
export function dbSkewCode(e) {
  const c = dbCodeOf(e);
  return c && /^42[0-9A-Z]{3}$/.test(c) ? c : null;
}

/** Text with every secret- or person-shaped run replaced, whitespace folded. */
export function scrubText(s) {
  return String(s == null ? '' : s)
    .replace(/[a-z][a-z0-9+.-]{1,15}:\/\/[^\s'"]+/gi, '<url>')
    .replace(/\b(password|passwd|pwd|secret|token|apikey|api_key|authorization)\b\s*[=:]\s*[^\s,;'"]+/gi, '$1=<redacted>')
    .replace(/\bbearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer <redacted>')
    .replace(/\beyJ[A-Za-z0-9_-]{6,}(\.[A-Za-z0-9_-]+){0,2}/g, '<jwt>')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
    .replace(/[^\s@'"<>]+@[^\s@'"<>]+\.[a-z]{2,}/gi, '<email>')
    .replace(/\b\d{1,3}(\.\d{1,3}){3}(:\d+)?\b/g, '<ip>')
    .replace(/(?=[A-Za-z0-9+/_-]*\d)[A-Za-z0-9+/_-]{32,}={0,2}/g, '<hex>')
    .replace(/\s+/g, ' ')
    .trim();
}

export const UNEXPECTED_TAG = '[hr-accrue] unexpected';

/** The one structured line an unexpected error writes: { path, verb, name, code, msg }. */
export function unexpectedLine(path, verb, e) {
  const name = e && typeof e === 'object' && typeof e.name === 'string' && /^[A-Za-z]{1,40}$/.test(e.name) ? e.name : typeof e;
  return UNEXPECTED_TAG + ' ' + JSON.stringify({
    path: path === 'tick' ? 'tick' : 'player',
    verb: typeof verb === 'string' && /^[a-z0-9_]{1,40}$/.test(verb) ? verb : null,
    name,
    code: dbCodeOf(e),
    msg: scrubText(e && typeof e === 'object' && 'message' in e ? e.message : e).slice(0, 160),
  });
}
