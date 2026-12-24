// ════════════════════════════════════════════════════════════════════════
// supabase/functions/shop-webhook/relay.js — THE PAYMENT COMPANY'S MESSAGES, HANDED TO THE DATABASE UNREAD.
//
// The payment company posts here with no Supabase login, so this one function runs with verify_jwt = false (supabase/config.toml).
// WHAT GUARDS IT INSTEAD: hr_shop_event (2141-paid-shop.sql) checks the HMAC signature over the exact bytes against a secret in the
// database's Vault, and does nothing for a message that fails. This function holds no secret, reads nothing in the message and
// decides nothing: it bounds the size, passes on the body and its signature, and turns the answer into a status the payment company
// understands (2xx: done; anything else: it sends the message again later).
//
// Plain JS, so tests/shop-edge.mjs drives the shipped bytes.
// ════════════════════════════════════════════════════════════════════════

/** hr_shop_event refuses more; a real message is a few KB. */
export const MAX_BYTES = 262144;

/* An error is an answer the payment company retries. A bad signature never becomes good, but a 400 is what its own guide asks for. */
const STATUS = { bad_message: 400, bad_signature: 400, unknown_payment: 409, not_configured: 503 };

/** The body as text, or null once it passes MAX_BYTES (counted as it arrives: a chunked body states no length). */
export async function readText(req, max = MAX_BYTES) {
  if (Number(req.headers.get('content-length') || 0) > max) return null;
  if (!req.body) return '';
  const reader = req.body.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) { await reader.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(n);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.byteLength; }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(all); } catch { return null; }
}

const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** @param {Request} req @param {{ url: string, key: string, fetch: typeof fetch }} o */
export async function relay(req, o) {
  if (req.method !== 'POST') return answer(405, { ok: false });
  const sig = req.headers.get('stripe-signature') || '';
  /* refused before the body is read: a call with no signature costs a header parse */
  if (!/^[\x20-\x7e]{10,1000}$/.test(sig) || !/(^|,)\s*v1=/.test(sig)) return answer(400, { ok: false });
  if (!o.url || !o.key) return answer(503, { ok: false });
  const body = await readText(req);
  if (!body) return answer(400, { ok: false });
  let res = null, out = null;
  try {
    res = await o.fetch(o.url + '/rest/v1/rpc/hr_shop_event', { method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: o.key }, body: JSON.stringify({ p_body: body, p_sig: sig }), signal: AbortSignal.timeout(15000) });
    out = await res.json();
  } catch { return answer(502, { ok: false }); }
  if (res.ok && out && out.ok === true) return answer(200, { ok: true });
  return answer((res.ok && out && STATUS[out.error]) || 502, { ok: false });
}
