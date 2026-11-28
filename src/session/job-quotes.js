// ════════════════════════════════════════════════════════════════════════
// src/session/job-quotes.js — THE JOBS LIST AND ITS QUOTES: THE ONE READER (docs/design/redesign/09-crafting.md 4.17).
//
// One read, hr_trade_job_quotes(p_slot) (1073-k1-job-slice.sql section 4b), asked by the open Work window; the envelope's trade_jobs is only
// { trades, job }. The Work window, its Start and its last-job line read the answer here and nowhere else. It is held per character session:
// never past a reload, never another hero's.
//   askJobQuotes(account, cs, opened, done)  asks when one is owed: the window opened; nothing answered yet; the running job ended; with no job
//                       running, the hero's version is not the quotes' own (a start or an end landed); past the server's `until`. One at a
//                       time, at most one in ASK_EVERY_MS (the server takes 30 a minute an account); after a refusal, one in WAIT_MS
//   jobListOf(cs)       { loading, off, rows, last, stock }   loading: nothing answered yet. off: the last ask was refused (rate_limited), so
//                       the list stays with every Start off until the next answer
//     a row             { id, name, trade, kind, band, face, rLevel, inputs, quote }
//     quote             { ok: true, count, countCap, fee, lenMs, level }, or the refusal { ok: false, error, count?, fee?, ... }, or null
//   replaceQuote(cs, recipe, quote)  a refused start's fresh quote takes the row's place before the words are said (nothing is merged)
// Nothing here works a quote out, and no price is read from it: hr_trade_job_start prices the job again under the hero's lock.
// ════════════════════════════════════════════════════════════════════════

const ASK_EVERY_MS = 3000;
const WAIT_MS = 30000;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const id = (v) => (typeof v === 'string' && /^[a-z0-9_]{1,64}$/.test(v) ? v : null);
const ms = (v) => { const n = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(n) ? n : null; };

function inputsOf(o) {
  const out = {};
  if (isObj(o)) for (const [k, v] of Object.entries(o)) if (id(k) && count(v)) out[k] = v;
  return out;
}

/* A quote as the server sent it. Its length is the server's: `ends_at` less the answer's own instant, else the work it spends. */
function quoteOf(q, at) {
  if (!isObj(q)) return null;
  if (q.ok === true) {
    if (!count(q.count) || count(q.fee) === null) return null;
    const ends = ms(q.ends_at);
    return { ok: true, count: q.count, countCap: count(q.count_cap), fee: q.fee, lenMs: ends !== null && at !== null ? Math.max(0, ends - at) : count(q.spent_ms), level: count(q.level) };
  }
  return { ok: false, error: typeof q.error === 'string' ? q.error : 'refused', level: count(q.level), need: count(q.need), band: count(q.band),
    itemId: id(q.item_id), countCap: count(q.count_cap), count: count(q.count), fee: count(q.fee) };
}

function rowsOf(list, at) {
  const rows = [];
  for (const r of list) {
    if (!isObj(r) || !id(r.id) || !id(r.face) || !id(r.trade)) continue;
    rows.push({ id: r.id, name: typeof r.name === 'string' ? r.name : r.id, trade: r.trade, kind: id(r.kind), band: count(r.band) ?? 0, face: r.face,
      rLevel: count(r.r_level) ?? 1, inputs: inputsOf(r.inputs), quote: quoteOf(r.quote, at) });
  }
  return rows;
}

function lastOf(l) {
  const r = isObj(l) && isObj(l.result) ? l.result : null;
  if (!r || !id(l.recipe)) return null;
  return { recipe: l.recipe, name: typeof l.name === 'string' ? l.name : l.recipe, face: id(l.face), settledAt: ms(l.settled_at),
    end: typeof r.end === 'string' ? r.end : null, attempts: count(r.attempts) ?? 0, plain: count(r.plain) ?? 0, fine: count(r.fine) ?? 0,
    master: count(r.master) ?? 0, returned: count(r.returned) ?? 0, refunded: count(r.refunded) ?? 0, xp: count(r.xp) ?? 0 };
}

function stockOf(o) {
  const stock = {};
  if (isObj(o)) for (const [k, v] of Object.entries(o)) if (id(k) && isObj(v)) stock[k] = { fine: count(v.fine) ?? 0, master: count(v.master) ?? 0 };
  return stock;
}

/* character session -> { list, until, version, hadJob, off, busy, askedAt } */
const HELD = new WeakMap();
const heldOf = (cs) => { let h = HELD.get(cs); if (!h) { h = { list: null, until: null, version: null, hadJob: false, off: false, busy: false, askedAt: -Infinity }; HELD.set(cs, h); } return h; };
const jobOn = (cs) => { const s = cs.read('trade_jobs'); return isObj(s) && isObj(s.job); };
const versionOf = (cs) => (cs.record && Number.isSafeInteger(cs.record.version) ? cs.record.version : null);

/** Ask for the quotes when a read is owed. Returns true when it asked; `done` repaints once the answer is held. */
export function askJobQuotes(account, cs, opened, done) {
  if (!account || !account.server || !cs || cs.status === 'closed' || !Number.isInteger(cs.slot) || !isObj(cs.read('trade_jobs'))) return false;
  const h = heldOf(cs), job = jobOn(cs);
  const now = typeof cs.now === 'function' ? cs.now() : Date.now(), srv = typeof cs.serverNow === 'function' ? cs.serverNow() : null;
  if (job) h.hadJob = true;
  const ended = h.hadJob && !job;
  const owed = opened || !h.list || ended || (!job && versionOf(cs) !== h.version) || (h.until !== null && Number.isFinite(srv) && srv >= h.until);
  /* (a job's end asks at once: its last-job line is the press's own answer) */
  if (!owed || h.busy || (!(ended && !h.off) && now - h.askedAt < (h.off ? WAIT_MS : ASK_EVERY_MS))) return false;
  h.busy = true;
  h.askedAt = now;
  Promise.resolve(account.server.rpc('hr_trade_job_quotes', { p_slot: cs.slot })).catch(() => null).then((ans) => {
    const b = ans && ans.ok && isObj(ans.body) && ans.body.ok === true && Array.isArray(ans.body.recipes) ? ans.body : null;
    h.busy = false;
    h.off = !b;
    if (b) {
      h.list = { rows: rowsOf(b.recipes, ms(b.at)), last: lastOf(b.last), stock: stockOf(b.stock) };
      h.until = ms(b.until);
      h.version = count(b.version);
      h.hadJob = jobOn(cs);
    }
    if (done) done();
  });
  return true;
}

/** The Jobs list as the server last answered it, or { loading: true } with no row while it has not. */
export function jobListOf(cs) {
  const h = cs ? HELD.get(cs) : null;
  return h && h.list ? { loading: false, off: h.off, ...h.list } : { loading: true, off: true, rows: [], last: null, stock: {} };
}

/** A refused start's own fresh quote: the row's, whole, in place of the one the press was made on. */
export function replaceQuote(cs, recipe, quote) {
  const h = HELD.get(cs), q = quoteOf(quote, null);
  if (h && h.list && q) h.list.rows = h.list.rows.map((r) => (r.id === recipe ? { ...r, quote: q } : r));
}
