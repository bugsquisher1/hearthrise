// supabase/functions/bug-digest/door.js: WHO MAY WAKE THE SUMMARY. The database alone, by the world tick's signature (2026-09-22-world-tick-derived-token.sql):
// `X-HR-Tick-Auth: v1 t=<30 s bucket> b=<sha256 of the body> m=<hmac of both>`, keyed by HR_TICK_SHARED_SECRET. The rules are hr-accrue/tick.js's, restated
// here because that file brings the hunting engine with it; tests/bug-digest.mjs signs with tick.js and holds the two to the same answers.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const HEADER = 'X-HR-Tick-Auth';
export const MAX_BYTES = 256;
const TOKEN = /^v1 t=(0|[1-9][0-9]{0,15}) b=([0-9a-f]{64}) m=([0-9a-f]{64})$/;
const BUCKET_SECONDS = 30, SKEW = 1, MIN_SECRET = 32;

const sha = (v) => createHash('sha256').update(v).digest();

/** The digest id a signed body names, or null for everything else: one answer for every reason. */
export function digestAsked(token, bytes, secret, nowMs) {
  const m = TOKEN.exec(typeof token === 'string' ? token : '');
  if (!m || typeof secret !== 'string' || secret.length < MIN_SECRET || !(bytes instanceof Uint8Array) || bytes.byteLength > MAX_BYTES) return null;
  if (Math.abs(Number(m[1]) - Math.floor(nowMs / 1000 / BUCKET_SECONDS)) > SKEW) return null;
  if (sha(bytes).toString('hex') !== m[2]) return null;
  const want = createHmac('sha256', secret).update(m[1] + '.' + m[2], 'utf8').digest('hex');
  if (!timingSafeEqual(sha(m[3]), sha(want))) return null;
  try {
    const b = JSON.parse(new TextDecoder().decode(bytes));
    return b && b.op === 'bug_digest' && Number.isSafeInteger(b.id) && b.id > 0 ? b.id : null;
  } catch { return null; }
}

/** The body's bytes, or null past MAX_BYTES: counted as they arrive, never held whole first. */
export async function smallBody(req) {
  if (!req.body) return null;
  const reader = req.body.getReader(), parts = [];
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.byteLength;
      if (n > MAX_BYTES) { await reader.cancel(); return null; }
      parts.push(value);
    }
  } catch { return null; }
  const out = new Uint8Array(n);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.byteLength; }
  return out;
}
