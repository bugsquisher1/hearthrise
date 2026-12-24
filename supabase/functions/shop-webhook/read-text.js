// The body of a request, bounded as it arrives. shop-webhook and shop-checkout each carry this file: a function is packed with its own folder and
// src/core and src/data only (tools/pack-edge.mjs), and tests/shop-edge.mjs SE-TWIN holds the two to the same bytes.

/** A payment message is a few KB, and hr_shop_event refuses more than this. */
export const MAX_BYTES = 65536;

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
