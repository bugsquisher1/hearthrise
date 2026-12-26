// What tools/qa/local-world.mjs and hr-accrue ask of Node, for a browser worker (../build.mjs aliases every node: import here).
import { Buffer } from 'buffer';
import { sha256, sha512 } from '@noble/hashes/sha2';
import { sha1 } from '@noble/hashes/sha1';
import { hmac } from '@noble/hashes/hmac';

/* the buffer package has no base64url */
const toS = Buffer.prototype.toString, from = Buffer.from, url = (s) => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
Buffer.prototype.toString = function (enc, a, b) { return enc === 'base64url' ? url(toS.call(this, 'base64', a, b)) : toS.call(this, enc, a, b); };
Buffer.from = (v, enc, n) => from.call(Buffer, v, enc === 'base64url' ? 'base64' : enc, n);
globalThis.Buffer = Buffer;
export { Buffer };

const HASH = { sha1, sha256, sha512 };
const bytesOf = (v, enc) => (typeof v === 'string' ? Buffer.from(v, enc || 'utf8') : v instanceof Uint8Array ? v : new Uint8Array(v));
const digester = (h) => { const o = { update(v, enc) { h.update(bytesOf(v, enc)); return o; }, digest(enc) { const b = Buffer.from(h.digest()); return enc ? b.toString(enc) : b; } }; return o; };
export const createHash = (n) => digester(HASH[n].create());
export const createHmac = (n, key) => digester(hmac.create(HASH[n], bytesOf(key)));
export const randomBytes = (n) => Buffer.from(crypto.getRandomValues(new Uint8Array(n)));
export const randomUUID = () => crypto.randomUUID();
export const webcrypto = globalThis.crypto;
export function timingSafeEqual(a, b) { if (a.length !== b.length) throw new RangeError('lengths differ'); let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }

const refuse = (name) => () => { throw new Error('link build: no ' + name + ' here'); };
export const mkdirSync = refuse('mkdirSync'), readFileSync = refuse('readFileSync'), readFile = async () => refuse('readFile')(), stat = async () => null, spawnSync = refuse('spawnSync'), createContext = refuse('vm'), runInContext = refuse('vm');
export const registerHooks = () => {};
export const extname = (p) => (/\.[^./]*$/.exec(p) || [''])[0], join = (...p) => p.join('/').replace(/\/+/g, '/'), normalize = (p) => p, dirname = (p) => p.replace(/\/[^/]*$/, ''), resolve = (p) => p;
export const fileURLToPath = () => '/w/tools/qa/x.mjs', pathToFileURL = (p) => ({ href: p });
export const process = { env: {}, argv: [], versions: { node: '24.0.0' }, platform: 'browser', exit: refuse('exit'), on() {} };

/* http: one server, called by message */
export const theServer = { handler: null, on: {} };
export function createServer(h) {
  theServer.handler = h;
  return { listen: (p, host, cb) => setTimeout(cb, 0), address: () => ({ port: 0 }), on: (n, f) => { theServer.on[n] = f; }, close: (cb) => cb && cb(), closeAllConnections() {} };
}
export function makeRequest(method, path, headers, body) {
  const req = { method, url: path, headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    on(n, f) { if (n === 'data' && body && body.byteLength) queueMicrotask(() => f(Buffer.from(new Uint8Array(body)))); if (n === 'end') setTimeout(f, 0); return req; } };
  return req;
}
export function makeResponse(done) {
  let status = 200, headers = {};
  const res = { headersSent: false, writeHead(s, h) { status = s; headers = { ...h }; res.headersSent = true; return res; }, on() { return res; },
    end(b) { const u = b === undefined || b === null ? null : bytesOf(b); done({ status, headers, body: u ? u.slice().buffer : null }); } };
  return res;
}
/* a socket whose frames are already text (build.mjs takes the RFC 6455 framing out of the bundle's copy) */
export function makeSocket(out, closed) {
  const on = {}; let upgraded = false;
  return { on(n, f) { on[n] = f; }, write(d) { if (!upgraded) { upgraded = true; return; } out(d); }, end() { closed(); if (on.close) on.close(); }, destroy() { closed(); if (on.close) on.close(); },
    say(d) { if (on.data) on.data(d); }, gone() { if (on.close) on.close(); } };
}
export default { Buffer, process };
