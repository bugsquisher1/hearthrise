// The world in a worker: tools/qa/local-world.mjs itself (its database restored from the dump, its real hr-accrue handler), its Node pieces
// answered by ./node-stubs.js, its HTTP and socket reached by message. Built by ../build.mjs.
import './node-stubs.js';
import '../../../../tests/_pglite-clock.mjs';
import { PGlite } from '@electric-sql/pglite';
import { K_SECRET } from '../../../../tests/world-tick-token-shims.mjs';
import { openWorld } from '../../local-world.mjs';
import { theServer, makeRequest, makeResponse, makeSocket } from './node-stubs.js';

const ORIGIN = 'https://hr.test';
const quiet = globalThis.fetch;
const handle = (m) => new Promise((ok) => {
  const url = new URL(m.url);
  theServer.handler(makeRequest(m.method, url.pathname + url.search, m.headers || {}, m.body), makeResponse(ok));
});
globalThis.fetch = async (input, init) => {
  const r = input instanceof Request ? input : new Request(String(input), init);
  if (!r.url.startsWith(ORIGIN)) return quiet(input, init);
  const a = await handle({ url: r.url, method: r.method, headers: Object.fromEntries(r.headers), body: r.method === 'GET' ? null : await r.arrayBuffer() });
  return new Response(a.body, { status: a.status, headers: a.headers });
};
/* the database's files, put back as the tar PGlite restores from */
async function dataDir(rows) {
  const out = [], enc = new TextEncoder();
  for (const [name, size, z] of rows) {
    const head = new Uint8Array(512), put = (at, s) => head.set(enc.encode(s), at), n = Math.max(0, size);
    put(0, name); put(100, size < 0 ? '0000700\0' : '0000600\0'); put(108, '0000000\0'); put(116, '0000000\0'); put(124, n.toString(8).padStart(11, '0') + '\0');
    put(136, '00000000000\0'); put(148, '        '); put(156, size < 0 ? '5' : '0'); put(257, 'ustar\u000000');
    put(148, head.reduce((a, b) => a + b, 0).toString(8).padStart(6, '0') + '\0 ');
    out.push(head);
    if (n) { out.push(await inflate(z), new Uint8Array((512 - (n % 512)) % 512)); }
  }
  out.push(new Uint8Array(1024));
  return new Blob(out);
}
const inflate = (z) => new Response(new Blob([Uint8Array.from(atob(z), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
const sockets = new Map();
let world = null;
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.t === 'boot') {
      const [wasmModule, initdb] = await Promise.all([WebAssembly.compile(m.wasm), WebAssembly.compile(m.initdb)]);
      const db = await PGlite.create({ loadDataDir: await dataDir(m.data), pgliteWasmModule: wasmModule, initdbWasmModule: initdb, fsBundle: new Blob([await inflate(m.fs)]) });
      await db.exec("set time zone 'UTC'");
      world = await openWorld({ tickMs: 5000, boot: async () => ({ db, tickSecret: K_SECRET }) });
      self.postMessage({ t: 'ready' });
    } else if (m.t === 'fetch') {
      const a = await handle(m);
      self.postMessage({ t: 'answer', id: m.id, status: a.status, headers: a.headers, body: a.body }, a.body ? [a.body] : []);
    } else if (m.t === 'ws-open') {
      const s = makeSocket((data) => self.postMessage({ t: 'ws', id: m.id, data }), () => self.postMessage({ t: 'ws', id: m.id, close: true }));
      sockets.set(m.id, s);
      const url = new URL(m.url);
      theServer.on.upgrade({ url: url.pathname + url.search, headers: { 'sec-websocket-key': 'local' } }, s);
      self.postMessage({ t: 'ws', id: m.id, open: true });
    } else if (m.t === 'ws-send') sockets.get(m.id)?.say(m.data);
    else if (m.t === 'ws-close') { sockets.get(m.id)?.gone(); sockets.delete(m.id); }
  } catch (err) { self.postMessage({ t: m.t === 'boot' ? 'failed' : 'answer', id: m.id, status: 500, headers: {}, body: null, error: String(err && err.stack || err) }); }
};
self.postMessage({ t: 'loaded' });
