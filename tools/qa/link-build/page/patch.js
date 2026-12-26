// The page's side of the link build (../build.mjs): the game asks for its own pictures, sheets and server by address; here every
// such address is answered from the files already in memory, or by the world running in ./world.js. Runs before any of the game's scripts.
(function () {
  const HR = window.__HR, BASE = HR.base, SERVER = HR.server;
  const byPath = new Map(), blobOf = new Map(), pathOf = new Map();
  for (const [path, type, how, body] of HR.files) byPath.set(path, { type, how, body });
  const bytes = (f) => (f.how === 'text' ? new TextEncoder().encode(f.body) : Uint8Array.from(atob(f.body), (c) => c.charCodeAt(0)));
  const text = (path) => { const f = byPath.get(path); return f ? (f.how === 'text' ? f.body : new TextDecoder().decode(bytes(f))) : null; };
  HR.text = text;
  /* a site path for an address, or null: absolute at this page, or relative as the site's own */
  function sitePath(url) {
    let u = String(url);
    if (u.startsWith(BASE)) u = u.slice(BASE.length); else if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return null;
    u = u.replace(/[?#].*$/, '').replace(/^(?:\.{1,2}\/|\/)+/, '');
    try { u = decodeURIComponent(u); } catch (e) { /* as written */ }
    return byPath.has(u) ? u : null;
  }
  function blobFor(path) {
    let b = blobOf.get(path);
    if (!b) { const f = byPath.get(path); b = URL.createObjectURL(new Blob([bytes(f)], { type: f.type })); blobOf.set(path, b); pathOf.set(b, BASE + path); }
    return b;
  }
  const toBlob = (url) => { const p = sitePath(url); return p && !/\.(css|json|js|md|html)$/.test(p) ? blobFor(p) : url; };
  const reach = BASE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ASSET = new RegExp('(?:' + reach + '|(?:\\.{1,2}\\/)*)assets\\/[A-Za-z0-9_@./-]+\\.(?:png|jpe?g|webp|svg|gif|mp3|ogg|woff2)(?:\\?[A-Za-z0-9=._&;-]*)?', 'g');
  const fix = (s) => (typeof s === 'string' && s.includes('assets/') ? s.replace(ASSET, toBlob) : s);
  const unfix = (s) => (typeof s === 'string' && s.includes('blob:') ? s.replace(/blob:[^\s"')]+/g, (b) => { const at = b.replace(/#.*$/, ''); return pathOf.get(at) || b; }) : s);

  /* ── attributes and properties ── */
  function wrap(proto, name) {
    const d = proto && Object.getOwnPropertyDescriptor(proto, name);
    if (!d || !d.set) return;
    Object.defineProperty(proto, name, { ...d, get() { return unfix(d.get.call(this)); }, set(v) { d.set.call(this, fix(v)); } });
  }
  wrap(HTMLImageElement.prototype, 'src'); wrap(HTMLImageElement.prototype, 'srcset'); wrap(HTMLSourceElement.prototype, 'src'); wrap(HTMLSourceElement.prototype, 'srcset');
  wrap(HTMLMediaElement.prototype, 'src');
  for (const n of ['src', 'currentSrc']) { const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, n); if (d && !d.set) Object.defineProperty(HTMLImageElement.prototype, n, { ...d, get() { return unfix(d.get.call(this)); } }); }
  const setA = Element.prototype.setAttribute, getA = Element.prototype.getAttribute;
  const ATTRS = new Set(['src', 'srcset', 'style', 'poster', 'xlink:href']);
  Element.prototype.setAttribute = function (n, v) { return setA.call(this, n, ATTRS.has(n) || (n === 'href' && this.tagName !== 'A' && this.tagName !== 'LINK') ? fix(String(v)) : v); };
  Element.prototype.getAttribute = function (n) { const v = getA.call(this, n); return ATTRS.has(n) ? unfix(v) : v; };
  for (const [proto, name] of [[Element.prototype, 'innerHTML'], [Element.prototype, 'outerHTML'], [ShadowRoot.prototype, 'innerHTML']]) {
    const d = Object.getOwnPropertyDescriptor(proto, name);
    Object.defineProperty(proto, name, { ...d, get() { return unfix(d.get.call(this)); }, set(v) { d.set.call(this, fix(v == null ? '' : String(v))); } });
  }
  const iah = Element.prototype.insertAdjacentHTML;
  Element.prototype.insertAdjacentHTML = function (w, h) { return iah.call(this, w, fix(String(h))); };
  const ccf = Range.prototype.createContextualFragment;
  Range.prototype.createContextualFragment = function (h) { return ccf.call(this, fix(String(h))); };
  const pfs = DOMParser.prototype.parseFromString;
  DOMParser.prototype.parseFromString = function (h, t) { return pfs.call(this, fix(String(h)), t); };
  const S = CSSStyleDeclaration.prototype, sp = S.setProperty, gp = S.getPropertyValue;
  S.setProperty = function (n, v, p) { return sp.call(this, n, fix(v == null ? v : String(v)), p || ''); };
  S.getPropertyValue = function (n) { return unfix(gp.call(this, n)); };
  for (const n of ['cssText', 'background', 'backgroundImage', 'maskImage', 'webkitMaskImage', 'mask', 'webkitMask', 'borderImage', 'borderImageSource', 'listStyleImage', 'cursor', 'content']) wrap(S, n);
  const st = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'style');
  if (st && st.set) Object.defineProperty(HTMLElement.prototype, 'style', { ...st, set(v) { st.set.call(this, fix(v)); } });

  /* ── stylesheets: the link stays where the game put it, switched off; a <style> beside it carries the rules ── */
  const fonts = new Map();
  function cssOf(path) {
    const dir = BASE + path.replace(/[^/]+$/, '');
    return text(path).replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (all, q, url) => {
      if (/^(data:|blob:|#)/.test(url)) return all;
      const p = sitePath(new URL(url, dir).href);
      if (!p) return all;
      if (/\.woff2$/.test(p)) { if (!fonts.has(p)) fonts.set(p, 'data:font/woff2;base64,' + byPath.get(p).body); return 'url("' + fonts.get(p) + '")'; }
      return 'url("' + blobFor(p) + '")';
    });
  }
  HR.cssOf = cssOf;
  const insertB = Node.prototype.insertBefore;
  function sheetIn(link) {
    if (link.__hrSheet || !link.isConnected) return;
    const path = sitePath(link.getAttribute('href') || '');
    if (!path) return;
    const style = document.createElement('style');
    style.setAttribute('data-from', path); style.textContent = cssOf(path);
    link.__hrSheet = style; insertB.call(link.parentNode, style, link.nextSibling);
    Object.defineProperty(link, 'sheet', { configurable: true, get: () => style.sheet });
    setTimeout(() => link.dispatchEvent(new Event('load')), 0);
  }
  const isSheet = (n) => n && n.nodeType === 1 && n.tagName === 'LINK' && n.rel === 'stylesheet' && sitePath(n.getAttribute('href') || '');
  for (const name of ['appendChild', 'insertBefore']) {
    const was = Node.prototype[name];
    Node.prototype[name] = function (n, ref) {
      const css = isSheet(n);
      if (css) n.disabled = true;
      if (n && n.tagName === 'LINK' && n.rel === 'modulepreload') return n;
      const out = name === 'appendChild' ? was.call(this, n) : was.call(this, n, ref);
      if (css) sheetIn(n);
      return out;
    };
  }
  const rm = Element.prototype.remove;
  Element.prototype.remove = function () { if (this.__hrSheet) { rm.call(this.__hrSheet); this.__hrSheet = null; } return rm.call(this); };

  /* ── fetch: the site's own files from memory, the server's calls to the world ── */
  let nextId = 1; const waits = new Map(), sockets = new Map();
  HR.world.addEventListener('message', (e) => {
    const m = e.data;
    if (m.t === 'answer') { const w = waits.get(m.id); waits.delete(m.id); if (w) w(m); }
    else if (m.t === 'ws') { const s = sockets.get(m.id); if (s) s._in(m); }
  });
  const ask = (m, move) => new Promise((ok) => { const id = nextId++; waits.set(id, ok); HR.world.postMessage({ ...m, id }, move || []); });
  HR.ask = async (path) => { const a = await ask({ t: 'fetch', url: SERVER + path, method: 'GET', headers: {}, body: null }); return JSON.parse(new TextDecoder().decode(a.body)); };
  const native = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const req = input instanceof Request ? input : null, url = new URL(req ? req.url : String(input), document.baseURI).href;
    if (url.startsWith(SERVER)) {
      const r = new Request(url, req ? req : init);
      if (r.signal && r.signal.aborted) throw new DOMException('Aborted', 'AbortError');
      const body = r.method === 'GET' || r.method === 'HEAD' ? null : await r.arrayBuffer();
      const answered = ask({ t: 'fetch', url, method: r.method, headers: Object.fromEntries(r.headers), body });
      const signal = (init && init.signal) || r.signal;
      const a = await (signal ? Promise.race([answered, new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason || new DOMException('Aborted', 'AbortError')), { once: true }))]) : answered);
      return new Response([101, 204, 205, 304].includes(a.status) ? null : a.body, { status: a.status, headers: a.headers });
    }
    const path = sitePath(url);
    if (path) { const f = byPath.get(path); return new Response(new Blob([bytes(f)]), { status: 200, headers: { 'content-type': f.type } }); }
    if (url.startsWith(BASE)) return new Response(/\.js(\?|$)/.test(url) ? '' : 'not found', { status: /\.js(\?|$)/.test(url) ? 200 : 404 });
    if (/^(data|blob):/.test(url)) return native(input, init);
    throw new TypeError('Failed to fetch');
  };
  class WorldSocket extends EventTarget {
    constructor(url) {
      super(); this.url = String(url); this.readyState = 0; this.protocol = ''; this.extensions = ''; this.bufferedAmount = 0; this.binaryType = 'blob'; this.id = nextId++;
      sockets.set(this.id, this); HR.world.postMessage({ t: 'ws-open', id: this.id, url: this.url });
    }
    _fire(type, ev) { const h = this['on' + type]; if (h) h.call(this, ev); this.dispatchEvent(ev); }
    _in(m) {
      if (m.open) { this.readyState = 1; this._fire('open', new Event('open')); }
      else if (m.close) { if (this.readyState === 3) return; this.readyState = 3; sockets.delete(this.id); this._fire('close', new CloseEvent('close', { code: 1000, wasClean: true })); }
      else if (this.readyState === 1) this._fire('message', new MessageEvent('message', { data: m.data }));
    }
    send(data) { HR.world.postMessage({ t: 'ws-send', id: this.id, data }); }
    close() { if (this.readyState > 1) return; this.readyState = 2; HR.world.postMessage({ t: 'ws-close', id: this.id }); setTimeout(() => this._in({ close: true }), 0); }
  }
  for (const [k, v] of [['CONNECTING', 0], ['OPEN', 1], ['CLOSING', 2], ['CLOSED', 3]]) { WorldSocket[k] = v; WorldSocket.prototype[k] = v; }
  window.WebSocket = WorldSocket;
})();
