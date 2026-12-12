// ════════════════════════════════════════════════════════════════════════
// tools/qa/chaos/client.mjs — ONE CHAOS ACCOUNT'S WIRE: sign-up, sign-in, an RPC, an engine intent (as the client builds it, or raw).
//
// The same endpoints the shipped client calls on a local world (tools/qa/local-world.mjs): /auth/v1, /rest/v1/rpc/<name>,
// /functions/v1/hr-accrue. Every answer goes to `onAnswer(entry)`; a refusal is data, never an exception. A network failure is
// retried as the client would (the key makes a repeat a replay).
// ════════════════════════════════════════════════════════════════════════
import { randomUUID } from 'node:crypto';
import { edgeBody } from '../../../src/session/edge-intents.js';
import { LOCAL_PASSWORD } from '../local-world.mjs';

export async function openChaosAccount(origin, name, onAnswer = () => {}) {
  const post = async (path, body, token, raw = false) => {
    const t0 = performance.now();
    const out = await post1(path, body, token, raw);
    out.ms = Math.round(performance.now() - t0);
    return out;
  };
  const post1 = async (path, body, token, raw = false) => {
    for (let i = 0; ; i++) {
      try {
        const res = await fetch(origin + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
          body: raw ? body : JSON.stringify(body) });
        const text = await res.text();
        let parsed = null;
        try { parsed = text ? JSON.parse(text) : null; } catch { parsed = { unparsed: text.slice(0, 300) }; }
        return { status: res.status, body: parsed };
      } catch (e) {
        if (i >= 3) return { status: 0, body: { code: 'network', message: String(e && e.message || e) } };
        await new Promise((r) => setTimeout(r, 300 * 4 ** i));
      }
    }
  };
  const email = name.toLowerCase() + '@local-world.test';
  await post('/auth/v1/signup', { email, password: LOCAL_PASSWORD });
  const login = async () => (await post('/auth/v1/token?grant_type=password', { email, password: LOCAL_PASSWORD })).body;
  const first = await login();
  if (!first || !first.access_token) throw new Error('chaos: sign-in refused for ' + email + ': ' + JSON.stringify(first));
  let token = first.access_token, tokenAt = performance.now();
  const uid = first.user.id;
  const fresh = async () => { if (performance.now() - tokenAt > 40 * 60000) { const l = await login(); if (l && l.access_token) { token = l.access_token; tokenAt = performance.now(); } } return token; };

  const done = (kind, fn, args, r, extra = {}) => {
    const entry = { kind, name: fn, args, status: r.status, body: r.body, ms: r.ms, ...extra };
    onAnswer(entry);
    return entry;
  };
  const okOf = (e) => e.status >= 200 && e.status < 300 && !(e.body && typeof e.body === 'object' && e.body.ok === false);
  const rpc = async (fn, args, extra) => { const e = done('rpc', fn, args, await post('/rest/v1/rpc/' + fn, args, await fresh()), extra); e.ok = okOf(e); return e; };
  /* an engine intent as the client builds it (edgeBody refuses what the client may not send: then it is sent RAW, flagged hostile) */
  const edge = async (slot, verb, fields, { idem, extra } = {}) => {
    const body = edgeBody(slot, verb, fields, idem || randomUUID());
    const e = done('edge', verb, fields, await post('/functions/v1/hr-accrue', body || { slot, verb, intentId: idem || randomUUID(), ...fields }, await fresh()),
      { ...(extra || {}), ...(body ? {} : { hostile: true }) });
    e.ok = okOf(e);
    return e;
  };
  /* a raw body to the engine: any shape at all (the abuser's) */
  const edgeRaw = async (body, extra) => { const e = done('edge-raw', String(body && body.verb || 'raw'), body, await post('/functions/v1/hr-accrue', typeof body === 'string' ? body : body, await fresh(), typeof body === 'string'), { hostile: true, ...(extra || {}) }); e.ok = okOf(e); return e; };
  /* a call with another account's token gone: no bearer at all */
  const anon = async (fn, args, extra) => { const e = done('rpc-anon', fn, args, await post('/rest/v1/rpc/' + fn, args, null), { hostile: true, ...(extra || {}) }); e.ok = okOf(e); return e; };
  return { name, email, uid, rpc, edge, edgeRaw, anon };
}
