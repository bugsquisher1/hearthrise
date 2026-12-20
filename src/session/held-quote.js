// ════════════════════════════════════════════════════════════════════════
// src/session/held-quote.js — A SERVER QUOTE THE ENVELOPE DOES NOT CARRY, HELD FOR ONE CHARACTER SESSION (lane/trait-reroll, 2026-12-19).
//
// The Trait reroll (./trait-reroll.js) and the party guide (./party-guide.js) each read one quote on demand: a section in every envelope
// would be a cost every hero pays (rule 10). One holder a verb, per character session and key, never past a reload, never another hero's.
//   heldQuote(read, parse, { every, wait, versioned })   read(server, args) is the module's own rpc call, its verb written there
//     .ask(account, cs, key, args, opened, moved, done)   asks when one is owed: `opened`, nothing answered yet, the last ask refused or
//        lost, the hero's record newer than the answer (not where `versioned` is false: a hunting hero's moves with every settle), or `moved` (a string of what else the quote counts) other than at the answer. One at
//        a time, at most one in `every` ms (`wait` once the server refused). An ask with no answer in LOST_MS is over. True when it asked
//     .of(cs, key)            { loading, off, why, q }: q the last parsed answer or null; off with the server's word once an ask failed
//     .take(cs, key, body, moved)   a quote a press answered, in the held one's place: an ask sent before it never takes it back
// parse(body) gives the quote or null for a body that is not one. Nothing here works a number out.
// ════════════════════════════════════════════════════════════════════════

const LOST_MS = 20000;
const nowOf = (cs) => (typeof cs.now === 'function' ? cs.now() : Date.now());
const versionOf = (cs) => (cs.record && Number.isSafeInteger(cs.record.version) ? cs.record.version : null);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/* the server's word on a refused read, or lost */
const whyOf = (ans) => {
  const said = ans && isObj(ans.body) && typeof ans.body.error === 'string' ? ans.body.error : ans && typeof ans.error === 'string' && !/^(network|no_token|http_)/.test(ans.error) ? ans.error : null;
  return said || 'lost';
};

/** One verb's holder (the header). */
export function heldQuote(read, parse, { every, wait, versioned = true }) {
  const HELD = new WeakMap();
  const heldOf = (cs, key) => {
    let m = HELD.get(cs);
    if (!m) { m = new Map(); HELD.set(cs, m); }
    let h = m.get(key);
    if (!h) { h = { q: null, version: null, moved: null, off: false, why: null, seq: 0, took: 0, out: 0, askedAt: -Infinity }; m.set(key, h); }
    return h;
  };
  const send = (account, cs, h, args, moved, done) => {
    const seq = ++h.seq;
    h.out = seq;
    h.askedAt = nowOf(cs);
    Promise.resolve().then(() => read(account.server, args)).catch(() => null).then((ans) => {
      const body = ans && ans.ok && isObj(ans.body) && ans.body.ok === true ? ans.body : null, q = body ? parse(body) : null;
      const version = body && Number.isSafeInteger(body.version) ? body.version : null;
      if (h.out === seq) h.out = 0;
      if (q && seq > h.took && !(h.version !== null && version !== null && version < h.version)) Object.assign(h, { q, version, moved, off: false, why: null, took: seq });
      else if (!q && seq === h.seq) { h.off = true; h.why = whyOf(ans); }
      if (done) done();
    });
    return true;
  };
  return Object.freeze({
    ask(account, cs, key, args, opened, moved, done) {
      if (!account || !account.server || !cs || cs.status === 'closed' || !Number.isInteger(cs.slot)) return false;
      const h = heldOf(cs, key), v = versionOf(cs);
      if (h.out && nowOf(cs) - h.askedAt >= LOST_MS) { h.out = 0; h.off = true; h.why = 'lost'; }
      if (h.out) return false;
      const owed = opened || !h.q || h.off || h.moved !== moved || (versioned && v !== null && (h.version === null || v > h.version));
      if (!owed || nowOf(cs) - h.askedAt < (h.off && h.why !== 'lost' ? wait : every)) return false;
      return send(account, cs, h, args, moved, done);
    },
    of(cs, key) {
      const m = cs ? HELD.get(cs) : null, h = m ? m.get(key) : null;
      return h && h.q ? { loading: false, off: h.off, why: h.why, q: h.q } : { loading: !(h && h.off), off: true, why: h ? h.why : null, q: null };
    },
    take(cs, key, body, moved) {
      const q = isObj(body) ? parse(body) : null;
      if (!q) return;
      const h = heldOf(cs, key);
      Object.assign(h, { q, version: versionOf(cs), moved, off: false, why: null, out: 0 });
      h.took = ++h.seq;
    },
  });
}
