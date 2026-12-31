// ════════════════════════════════════════════════════════════════════════
// src/session/job-quotes.js — THE JOBS LIST AND ITS QUOTES: THE ONE READER (docs/design/redesign/09-crafting.md 4.17).
//
// One read, hr_trade_job_quotes(p_slot) (1073-k1-job-slice.sql section 4b), asked by the open Work window; the envelope's trade_jobs is only
// { trades, job }. The Work window, its Start and its last-job line read the answer here and nowhere else. It is held per character session:
// never past a reload, never another hero's.
//   askJobQuotes(account, cs, opened, done)  asks when one is owed (HANDOFFS 2026-11-28 bench-cut-quotes, item 4): the window opened; nothing
//                       answered yet; the last ask was refused or lost; the running job ended; past the server's `until`; and, while this
//                       hero could start a job (no job, no hunt, no fuel run), the record is NEWER than the quotes (a start or an end
//                       landed), or the purse or the Storage of the inputs moved since they were read (another hero's hunt or job). One at
//                       a time, at most one in ASK_EVERY_MS, MOVED_EVERY_MS for what another hero moved and WAIT_MS once refused
//                       (the server takes 30 a minute an account: two open tabs stay under it). A record BEHIND the quotes is the
//                       record's to read (cs.load), once an answer, never a reason to ask again. An ask with no answer in LOST_MS is over
//   askLastJob(account, cs, job, done)       the result of a job the page saw end elsewhere, read once (the alert centre, the away card)
//   jobListOf(cs)       { loading, off, why, rows, last, stock, use, work }   loading: nothing answered yet and nothing refused. off: the last ask was
//                       refused or lost (`why`: the server's code, or lost), so every Start is off until the next answer; the list stays
//     a row             { id, name, trade, kind, band, face, rLevel, inputs, quote, each }
//     each              { lot, ms, xp, level, needs, short } on a row that cannot start (an open one's quote or order says it): what the smallest
//                       amount takes and gives: its work time, its XP, the company's Level in the trade, its materials, and what bag and
//                       Storage lack of them. A whole batch while the Work switch is off, as its quote counts. Below the job's Level, ms and
//                       xp are those at the job's Level. null on an open row and from a server without 1689
//     use               { <item>: n } the company's real use of each good an hour of its hunting, from its last 7 days of hunts
//                       (1646-kit-real-hours.sql hr_trade_hour_use); {} for a company that has not hunted. Display only (a kit's hours)
//     quote             { ok: true, count, countCap, fee, made, ruleMs, lenMs, level }, or the refusal { ok: false, error, fee?, need?, needMs?, ... },
//                       or null. count is the SETS the time left fits (1109), made the goods they should make (the server's "about"), ruleMs
//                       the time the standing work rule's blocks carry; a last job's sets are what it made, its plain/fine/master the goods,
//                       its took/back what its start took and its settle handed back, by place (trade-sections.js placesOf)
//   replaceQuote(cs, recipe, quote)  a refused start's fresh quote takes the row's place before the words are said (nothing is merged), and
//                       an answer to an ask sent before that press never takes it back
//   pickCount(account, cs, recipe, n, done)  THE AMOUNT (QA pass 15, 1128-job-amount.sql): a count from 1 to the row's whole count, its quote
//                       the server's own for that count (hr_trade_job_count_quote); the whole count is no pick
//   rowQuoteOf(cs, row) what the row's Start sends: the picked count and its server quote, else the list's whole quote
// Nothing here works a quote out, and no price is read from it: hr_trade_job_start prices the job again under the hero's lock.
// ════════════════════════════════════════════════════════════════════════
import { goldOf, bankOf, depotOf } from './item-sections.js';
import { openJobOf, townFree, placesOf } from './trade-sections.js';
import { say } from '../data/lang.js';
import { isShutKind } from './open-jobs.js';

const ASK_EVERY_MS = 5000;
const MOVED_EVERY_MS = 10000;
const WAIT_MS = 30000;
const LOST_MS = 20000;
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
    /* the time the job takes: to its end at the hero's stop, plus what the standing work rule's blocks carry past it (1109 rule_ms) */
    const rule = count(q.rule_ms) ?? 0;
    return { ok: true, count: q.count, countCap: count(q.count_cap), fee: q.fee, made: count(q.made), ruleMs: rule,
      lenMs: ends !== null && at !== null ? Math.max(0, ends - at) + rule : count(q.spent_ms), level: count(q.level), work: workOf(q.work) };
  }
  return { ok: false, error: typeof q.error === 'string' ? q.error : 'refused', level: count(q.level), need: count(q.need), band: count(q.band),
    itemId: id(q.item_id), countCap: count(q.count_cap), count: count(q.count), fee: count(q.fee), leftMs: count(q.left_ms), needMs: count(q.need_ms),
    tier: count(q.tier), price: count(q.price), work: workOf(q.work) };
}

/* AN ORDER BY AMOUNT (the Work economy lane, 2026-12-22; the owner: "600 turnip juice instead of 2 hours of turnip juice"): a row's `order`, the
   server's quote for an amount of the GOODS, not tries. { lot, max, amount, count, made, needs, level, lenMs, ruleMs, work } open, or a refusal
   with `lot` beside the old quote's fields. `made` is the expected yield, under `amount` where a recipe can fail. Null on a server without it:
   the screen then orders by the whole quote, as before. */
function orderOf(o, at) {
  if (!isObj(o)) return null;
  const lot = Math.max(1, count(o.lot) ?? 1);
  if (o.ok === true) {
    if (count(o.amount) === null) return null;
    const ends = ms(o.ends_at), rule = count(o.rule_ms) ?? 0, needs = {};
    if (isObj(o.needs)) for (const [k, v] of Object.entries(o.needs)) if (id(k) && count(v) !== null) needs[k] = v;
    return { ok: true, lot, max: count(o.max) ?? o.amount, amount: o.amount, count: count(o.count) ?? o.amount, made: count(o.made) ?? o.amount, needs,
      level: count(o.level), ruleMs: rule, lenMs: ends !== null && at !== null ? Math.max(0, ends - at) + rule : count(o.spent_ms), work: workOf(o.work) };
  }
  const q = quoteOf(o, at);
  return q ? Object.assign(q, { lot, max: count(o.max) ?? 0, amount: count(o.amount) }) : null;
}

/* WHAT A START TAKES BESIDE ITS FEE (1502-work-benches.sql §3, while the benches are lit): the trade's worn tools it replaces, their gold, and
   `gold` all the start takes. Null while dark. */
function workOf(w) {
  if (!isObj(w)) return null;
  /* `made`: how many of the `tools` the start takes from Storage (a crafted tool); the rest are bought, for tool_gold */
  return { tools: count(w.tools) ?? 0, made: count(w.made) ?? 0, toolGold: count(w.tool_gold) ?? 0, gold: count(w.gold) ?? 0, fit: fitOf(w.fit) };
}

/* THE FITTING A TRADE'S TOOL TAKES (1693-tool-fittings.sql §2), null for none chosen: `on` a start has it, taking `take` fresh ones from Storage;
   off, none is left, or (`idle`, a quote's only) it would give this job nothing. */
function fitOf(f) {
  return isObj(f) && id(f.id) ? { id: f.id, on: f.on === true, idle: f.idle === true, take: count(f.take) ?? 0, leftMs: count(f.left_ms) ?? 0, stock: count(f.stock) ?? 0 } : null;
}

/** STORAGE'S SLOTS FOR `kinds` (a job's goods and materials) by the start's own count (1645-work-amounts.sql: a kind Storage does not hold takes one):
    { need, free, sure }, or null when they fit or the section has not come. A kind kept for a Market listing takes none, and `depot` says how many are
    kept, not which: `sure` is false while those could cover the shortfall, and then nothing may be refused on it. */
export function slotsShort(cs, kinds) {
  const d = depotOf(cs), held = new Set((bankOf(cs) || []).map((r) => r.id));
  const need = new Set(kinds.filter((k) => !held.has(k))).size;
  if (!d || !need) return null;
  const free = Math.max(0, d.cap - d.used - d.reserved);
  return need > free ? { need, free, sure: need - Math.min(need, d.reserved) > free } : null;
}

/** ALL THE GOLD A QUOTE'S START TAKES: the fee, or while the benches are lit the server's `work.gold` (the fee is 0 there and a worn tool is not).
    What the row says, what the purse is held to, and what hr_trade_job_start compares. Pure. */
export const startGold = (q) => (q.work ? q.work.gold : q.fee);

/* what one lot of the job takes and gives, whatever shuts it (1689-work-row-each.sql); null on an open row and from an older server */
function eachOf(e) {
  if (!isObj(e) || !count(e.lot) || !count(e.ms)) return null;
  return { lot: e.lot, ms: e.ms, xp: count(e.xp), level: count(e.level), needs: inputsOf(e.needs), short: inputsOf(e.short) };
}

function rowsOf(list, at) {
  const rows = [];
  for (const r of list) {
    if (!isObj(r) || !id(r.id) || !id(r.face) || !id(r.trade) || isShutKind(r.kind)) continue;
    rows.push({ id: r.id, name: typeof r.name === 'string' ? say(r.name) : r.id, trade: r.trade, kind: id(r.kind), band: count(r.band) ?? 0, face: r.face,
      rLevel: count(r.r_level) ?? 1, inputs: inputsOf(r.inputs), quote: quoteOf(r.quote, at), order: orderOf(r.order, at), each: eachOf(r.each) });
  }
  return rows;
}

/* the newest settled job's result; its trade is its recipe's row's; took/back by place (1190) */
function lastOf(l, rows) {
  const r = isObj(l) && isObj(l.result) ? l.result : null;
  if (!r || !id(l.recipe)) return null;
  return { id: typeof l.id === 'string' ? l.id : null, recipe: l.recipe, trade: (rows.find((x) => x.id === l.recipe) || { trade: null }).trade, name: typeof l.name === 'string' ? say(l.name) : l.recipe, face: id(l.face), settledAt: ms(l.settled_at),
    end: typeof r.end === 'string' ? r.end : null, attempts: count(r.attempts) ?? 0, plain: count(r.plain) ?? 0, fine: count(r.fine) ?? 0,
    master: count(r.master) ?? 0, returned: count(r.returned) ?? 0, refunded: count(r.refunded) ?? 0, feeBack: count(r.fee_refund) ?? 0, xp: count(r.xp) ?? 0,
    sets: count(r.sets), out: count(r.out) ?? 1, amount: count(l.amount) ?? count(r.amount), took: placesOf(r.took), back: placesOf(r.back) };
}

/* THE COMPANY'S REAL USE AN HOUR (1646-kit-real-hours.sql hr_trade_hour_use, the answer's `use.per_hour`): only goods named well, each a positive finite rate */
function useOf(o) {
  const out = {};
  const per = isObj(o) && isObj(o.per_hour) ? o.per_hour : null;
  if (per) for (const [k, v] of Object.entries(per)) { const n = typeof v === 'string' ? Number(v) : v; if (id(k) && Number.isFinite(n) && n > 0 && n < 1e9) out[k] = n; }
  return out;
}

/* THE WORKSTATIONS AND THE TOOL (1502-work-benches.sql §4 hr_work_view, the answer's `work`): null while the benches are dark. Every price is
   the server's and is priced again by hr_bench_buy_shown. */
function benchesOf(w) {
  if (!isObj(w)) return null;
  const tool = isObj(w.tool) ? { lifeMs: count(w.tool.life_ms), price: count(w.tool.price), wearsFrom: count(w.tool.wears_from) } : null;
  /* each trade's own: its bench tier and pace, the work worn into its tool since the last one, the tools the next start replaces and their gold */
  const trades = {};
  if (isObj(w.trades)) for (const [k, v] of Object.entries(w.trades)) if (id(k) && isObj(v)) trades[k] = { tier: count(v.tier), pacePm: count(v.pace) ?? 1000, wornMs: count(v.worn_ms) ?? 0, lifeMs: count(v.life_ms), tools: count(v.tools) ?? 0, made: count(v.made) ?? 0, toolGold: count(v.tool_gold) ?? 0, stock: count(v.stock) ?? 0, fit: fitOf(v.fit) };
  /* every fitting there is, the server's effect of each, the time left on the ones in use and Storage's stock; none before 1693 */
  const fits = (Array.isArray(w.fits) ? w.fits : []).filter((f) => isObj(f) && id(f.id) && id(f.item)).map((f) => ({ id: f.id, item: f.item, pacePm: count(f.pace_pm) ?? 1000, yieldPm: count(f.yield_pm) ?? 0, xpPm: count(f.xp_pm) ?? 1000,
    leftMs: count(f.left_ms) ?? 0, stock: count(f.stock) ?? 0 }));
  const benches = [];
  for (const b of Array.isArray(w.benches) ? w.benches : []) {
    if (!isObj(b) || !id(b.trade)) continue;
    const tierOf = (x) => ({ tier: count(x.tier), opens: count(x.opens), price: count(x.price), pacePm: count(x.pace_pm), open: x.open === true, goods: inputsOf(x.goods),
      /* how many recipes the tier opens, how many the account's hunting grounds allow today, and the lowest band still shut; null before 1800 */
      recipes: count(x.recipes), usable: count(x.usable), band: count(x.band) });
    const n = isObj(b.next) ? tierOf(b.next) : null;
    benches.push({ trade: b.trade, tier: count(b.tier) ?? 1, top: count(b.top) ?? 1, pacePm: count(b.pace_pm) ?? 1000, level: count(b.level) ?? 1, next: n && n.tier !== null ? n : null,
      later: (Array.isArray(b.later) ? b.later : []).filter(isObj).map(tierOf).filter((x) => x.tier !== null && x.price !== null) });
  }
  return { tool, trades, fits, benches };
}

function stockOf(o) {
  const stock = {};
  if (isObj(o)) for (const [k, v] of Object.entries(o)) if (id(k) && isObj(v)) stock[k] = { fine: count(v.fine) ?? 0, master: count(v.master) ?? 0 };
  return stock;
}

/* character session -> what the last answer held (the list, `until`, the `version`, and `moved`: the purse and Storage it was read at); the
   asks: `seq` sent, `took` the newest taken (an older ask's answer is never taken over it), `out` the one still out and when it went. */
const HELD = new WeakMap();
const heldOf = (cs) => {
  let h = HELD.get(cs);
  if (!h) {
    h = { list: null, items: new Set(), until: null, version: null, moved: null, hadJob: false, off: false, why: null, seq: 0, took: 0, out: 0, askedAt: -Infinity, behind: null, again: false };
    HELD.set(cs, h);
  }
  return h;
};
const versionOf = (cs) => (cs.record && Number.isSafeInteger(cs.record.version) ? cs.record.version : null);
/* What the quotes count that the hero's version does not move with: the account's purse, and its Storage of the goods the jobs use. */
const movedOf = (cs, items) => (goldOf(cs) ?? '') + '|' + (bankOf(cs) || []).filter((r) => items.has(r.id)).map((r) => r.id + ':' + r.qty).sort().join(',');
const nowOf = (cs) => (typeof cs.now === 'function' ? cs.now() : Date.now());
const usable = (account, cs) => !!account && !!account.server && !!cs && cs.status !== 'closed' && Number.isInteger(cs.slot) && isObj(cs.read('trade_jobs'));

/* Why an ask gave no list: the server's own refusal (rate_limited, gm_walled, not_open …), or `lost` when nothing it said came back. */
const whyOf = (ans) => {
  const said = ans && isObj(ans.body) && typeof ans.body.error === 'string' ? ans.body.error : ans && typeof ans.error === 'string' && !/^(network|no_token|http_)/.test(ans.error) ? ans.error : null;
  return said || 'lost';
};
/* An answer that never came is asked again soon; one the server gave (too fast, a Game Master's account, not open) waits. */
const waitOf = (h) => (h.why === 'lost' ? ASK_EVERY_MS : WAIT_MS);

/* ONE ASK. Its answer is taken unless a later ask's (or a refused start's fresh quote) already was, or it was read at an older version. */
function send(account, cs, h, done) {
  const seq = ++h.seq;
  h.out = seq;
  h.askedAt = nowOf(cs);
  h.again = false;
  Promise.resolve().then(() => account.server.rpc('hr_trade_job_quotes', { p_slot: cs.slot })).catch(() => null).then((ans) => {
    const b = ans && ans.ok && isObj(ans.body) && ans.body.ok === true && Array.isArray(ans.body.recipes) ? ans.body : null;
    const version = b ? count(b.version) : null;
    if (h.out === seq) h.out = 0;
    if (b && seq > h.took && !(h.version !== null && version !== null && version < h.version)) {
      const rows = rowsOf(b.recipes, ms(b.at)), items = new Set(rows.flatMap((r) => Object.keys(r.inputs)));
      Object.assign(h, { list: { rows, last: lastOf(b.last, rows), stock: stockOf(b.stock), use: useOf(b.use), work: benchesOf(b.work) }, items, until: ms(b.until), version, moved: movedOf(cs, items),
        hadJob: !!openJobOf(cs), off: false, why: null, took: seq });
    } else if (!b && seq === h.seq) {
      h.off = true;
      h.why = whyOf(ans);
    }
    if (done) done();
  });
  return true;
}

/* An ask with no answer in LOST_MS is over: every Start is off, and the next one goes. */
function lost(cs, h) {
  if (!h.out || nowOf(cs) - h.askedAt < LOST_MS) return;
  h.out = 0;
  h.off = true;
  h.why = 'lost';
}

/** Ask for the quotes when a read is owed. Returns true when it asked; `done` repaints once the answer is held. */
export function askJobQuotes(account, cs, opened, done) {
  if (!usable(account, cs)) return false;
  const h = heldOf(cs), job = openJobOf(cs), can = townFree(cs), v = versionOf(cs);
  lost(cs, h);
  if (job) h.hadJob = true;
  /* the quotes are ahead of the record on screen: that is the record's read, once an answer */
  if (h.version !== null && v !== null && h.version > v && h.behind !== h.version && typeof cs.load === 'function') { h.behind = h.version; cs.load(); }
  if (h.out) return false;
  const srv = typeof cs.serverNow === 'function' ? cs.serverNow() : null;
  const ended = h.hadJob && !job;
  const newer = can && v !== null && (h.version === null || v > h.version);
  const owed = opened || !h.list || h.off || h.again || newer || (h.until !== null && Number.isFinite(srv) && srv >= h.until);
  if (!ended && !owed && !(can && h.moved !== movedOf(cs, h.items))) return false;
  /* (a job's end asks at once: its last-job line is the press's own answer) */
  const wait = h.off ? waitOf(h) : ended ? 0 : owed ? ASK_EVERY_MS : MOVED_EVERY_MS;
  return nowOf(cs) - h.askedAt < wait ? false : send(account, cs, h, done);
}

/** The press on screen moved goods into Storage for this list (the window's Move to Storage): its next ask goes at once, not after the wait
    (playtest loop 11: "Moved to Storage" stood over "Not enough materials" until another job was pressed). */
export function askAgain(cs) {
  const h = heldOf(cs);
  h.again = true;
  h.askedAt = -Infinity;
}

/** A press's own answer carried the workstations and tools (1693-tool-fittings.sql §5): they stand at once, and the quotes they moved are asked again. */
export function takeWork(cs, work) {
  const h = HELD.get(cs), w = benchesOf(work);
  if (h && h.list && w) h.list.work = w;
  askAgain(cs);
}

/** The count picked on a row, kept over a change that moves this hero's record but not the day (a tool's fitting): called before the change, and what
    it returns after it, which asks the same count again. */
export function keepPick(account, cs, recipe) {
  const p = PICKS.has(cs) ? PICKS.get(cs).get(recipe) : null;
  return (done) => (p ? pickCount(account, cs, recipe, p.count, done, true) : false);
}

/** The result of `job` (its id) once the server has settled it, or null until it is read: asked for at most once every ASK_EVERY_MS. */
export function askLastJob(account, cs, job, done) {
  if (!usable(account, cs)) return null;
  const h = heldOf(cs), last = h.list ? h.list.last : null;
  if (last && last.id === job) return last;
  lost(cs, h);
  if (!h.out && nowOf(cs) - h.askedAt >= (h.off ? waitOf(h) : ASK_EVERY_MS)) send(account, cs, h, done);
  return null;
}

/** The Jobs list as the server last answered it; with none yet, no row, and `loading` until it answers or refuses. */
export function jobListOf(cs) {
  const h = cs ? HELD.get(cs) : null;
  return h && h.list ? { loading: false, off: h.off, why: h.why, ...h.list }
    : { loading: !(h && h.off), off: true, why: h ? h.why : null, rows: [], last: null, stock: {}, use: {}, work: null };
}

/** The same list for the window that starts whole batches (a phone's Work, ../shell/windows/work-jobs.js): a row whose goods in hand make less than one batch
    is quoted by its order, `part` the amount its Start sends (played on a phone, 2026-12-25: 6 Raw Rat Meat of a batch's 23 could not be cooked). */
export function partListOf(cs) {
  const list = jobListOf(cs), part = (r) => !!r.quote && !r.quote.ok && r.quote.error === 'short_inputs' && !!r.order && r.order.ok;
  return list.rows.some(part) ? { ...list, rows: list.rows.map((r) => (part(r) ? { ...r, quote: { ...r.order, fee: 0, part: r.order.amount } } : r)) } : list;
}

/** A refused start's own fresh quote: the row's, whole, in place of the one the press was made on. A picked amount goes with it: the
    player reads the fresh whole quote and picks again. */
export function replaceQuote(cs, recipe, quote) {
  const h = HELD.get(cs), q = quoteOf(quote, null);
  if (!h || !h.list || !q) return;
  h.list.rows = h.list.rows.map((r) => (r.id === recipe ? { ...r, quote: q } : r));
  h.again = h.again || !!h.out;
  h.out = 0;
  h.took = ++h.seq;
  const p = PICKS.get(cs), o = ORDERS.get(cs);
  if (p) p.delete(recipe);
  if (o) o.delete(recipe);
}

/* ── A PICKED AMOUNT (QA pass 15 item 2; 1128-job-amount.sql) ──────────────────────────────────────────────────────────────────────────
   Smelt took all 143 Copper Ore and stranded the House deed: the list quotes the most the day, the time, the stock and the purse allow, and
   nothing let the player ask for fewer. A pick is per character session and recipe: { count, version, quote, asking, why }, the count
   clamped to 1..the list's count (the list's own count is no pick at all), and its quote the SERVER's (hr_trade_job_count_quote, one ask a
   pick, the list's rate bucket). Display state: never past a reload, and dropped once this hero's record moves on (a start, an end). */
const PICKS = new WeakMap();
const picksOf = (cs) => {
  let p = PICKS.get(cs);
  if (!p) { p = new Map(); PICKS.set(cs, p); }
  return p;
};

/* THE SAME AMOUNT AGAIN IS NO NEW ASK: a number typed is asked for once the typing rests, and leaving the box says it again, so every slow typist asked twice
   and a Start pressed from the box waited for an answer the row already had. The pick on record answers; one still out answers to the newer `done`. */
function sameAgain(p, n, cs, done) {
  if (!p || (p.count ?? p.amount) !== n || p.version !== versionOf(cs) || p.why) return false;
  if (p.asking) p.done = done || p.done; else if (done) done();
  return true;
}

/** Pick `n` tries of `recipe` and ask the server's quote for that count; true when it asked, has it already (`fresh` asks all the same) or dropped the
    pick: the whole count. */
export function pickCount(account, cs, recipe, n, done, fresh = false) {
  const row = jobListOf(cs).rows.find((r) => r.id === recipe);
  const whole = row && row.quote && row.quote.ok ? row.quote.count : null;
  if (!usable(account, cs) || whole === null || !Number.isFinite(n)) return false;
  const c = Math.max(1, Math.min(whole, Math.floor(n)));
  const picks = picksOf(cs);
  if (c === whole) { picks.delete(recipe); if (done) done(); return true; }
  if (!fresh && sameAgain(picks.get(recipe), c, cs, done)) return true;
  const p = { count: c, version: versionOf(cs), quote: null, asking: true, why: null, done };
  picks.set(recipe, p);
  Promise.resolve().then(() => account.server.rpc('hr_trade_job_count_quote', { p_slot: cs.slot, p_recipe: recipe, p_count: c })).catch(() => null).then((ans) => {
    if (picks.get(recipe) !== p) return;   // a newer pick, or the pick was dropped
    const b = ans && ans.ok && isObj(ans.body) && ans.body.ok === true ? ans.body : null;
    p.asking = false;
    p.quote = b ? quoteOf(b.quote, ms(b.at)) : null;
    p.why = b ? null : whyOf(ans);
    if (p.done) p.done();
  });
  return true;
}

/* ── AN ORDER BY AMOUNT (the new Work screen, src/shell/windows/work-iron/; the owner 2026-12-22: amounts, never hours) ──────────────────
   A pick of goods, not tries: per character session and recipe, { amount, version, order, asking, why }, the amount brought to a whole lot and
   held to the row's `order.max`; its order the SERVER's (hr_trade_order_quote, one ask a pick, the jobs read's rate bucket). Dropped as a
   count pick is. */
const ORDERS = new WeakMap();
const ordersOf = (cs) => {
  let p = ORDERS.get(cs);
  if (!p) { p = new Map(); ORDERS.set(cs, p); }
  return p;
};
/** `n` of a row's goods as the server would take them: a whole number of lots, at least one, at most the row's max. Pure. */
export function lotAmount(order, n) {
  if (!order || !Number.isFinite(n)) return null;
  const lot = order.lot || 1, max = Math.max(0, order.max || 0);
  if (max < lot) return 0;
  return Math.max(lot, Math.min(max, Math.round(n / lot) * lot));
}

/** Order `n` of `recipe`'s goods and ask the server's order for that amount; true when it asked (or dropped the pick: the row's max). */
export function pickAmount(account, cs, recipe, n, done) {
  const row = jobListOf(cs).rows.find((r) => r.id === recipe), o = row && row.order && row.order.ok ? row.order : null;
  if (!usable(account, cs) || !o || !Number.isFinite(n)) return false;
  const amount = lotAmount(o, n), picks = ordersOf(cs);
  if (!amount || amount === o.max) { picks.delete(recipe); if (done) done(); return true; }
  if (sameAgain(picks.get(recipe), amount, cs, done)) return true;
  const p = { amount, version: versionOf(cs), order: null, asking: true, why: null, done };
  picks.set(recipe, p);
  Promise.resolve().then(() => account.server.rpc('hr_trade_order_quote', { p_slot: cs.slot, p_recipe: recipe, p_amount: amount })).catch(() => null).then((ans) => {
    if (picks.get(recipe) !== p) return;
    const b = ans && ans.ok && isObj(ans.body) && ans.body.ok === true ? ans.body : null;
    p.asking = false;
    p.order = b ? orderOf(b.order, ms(b.at)) : null;
    p.why = b ? null : whyOf(ans);
    if (p.done) p.done();
  });
  return true;
}

/** THE ORDER A ROW'S START SENDS: the picked amount's server order, else the row's own (its max). { picked, amount, order, asking, why, whole };
    `whole` null on a server without orders, `order` null while the pick is asked or was refused. */
export function rowOrderOf(cs, r) {
  /* `whole` is the server's order for the row, open or refused (a refusal still carries the lot and a max of 0); null when the list has none */
  const whole = r && r.order ? r.order : null, open = whole && whole.ok ? whole : null;
  const picks = cs ? ORDERS.get(cs) : null;
  let p = picks ? picks.get(r.id) : null;
  if (p && (!open || p.amount >= open.max || (p.version !== null && versionOf(cs) !== null && versionOf(cs) > p.version))) { picks.delete(r.id); p = null; }
  if (!p) return { picked: false, amount: whole ? whole.max : null, order: open, asking: false, why: null, whole };
  return { picked: true, amount: p.amount, order: p.order, asking: p.asking, why: p.why, whole };
}

/** WHAT A ROW'S START SENDS: the picked count and the server's quote for it, else the list's own whole quote.
    { picked, count, quote (null while the pick's answer is out, or when it was refused: `why`), asking, why, whole (the list's count) } */
export function rowQuoteOf(cs, r) {
  const whole = r && r.quote && r.quote.ok ? r.quote.count : null;
  const picks = cs ? PICKS.get(cs) : null;
  let p = picks ? picks.get(r.id) : null;
  /* a pick outlives no move of this hero's record (its start or end: the next list is another day's), nor a list that no longer reaches it */
  if (p && (whole === null || p.count >= whole || (p.version !== null && versionOf(cs) !== null && versionOf(cs) > p.version))) { picks.delete(r.id); p = null; }
  if (!p) return { picked: false, count: whole, quote: r ? r.quote : null, asking: false, why: null, whole };
  return { picked: true, count: p.count, quote: p.quote, asking: p.asking, why: p.why, whole };
}
