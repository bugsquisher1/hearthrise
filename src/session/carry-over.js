// ════════════════════════════════════════════════════════════════════════
// src/session/carry-over.js — CARRY-OVER IN THE BROWSER: THE SERVER'S QUOTE FOR ONE PIECE, AND THE ONE PRESS (lane/carry-over, 2026-12-05;
//   supabase/migrations/1144-carry-over.sql, docs/design/redesign/21-flame-temper-imbue-loot.md section 2.3).
//
// One read, hr_carry_quotes(p_slot, p_piece), asked when the Inventory opens a piece's Carry over; one press, hr_carry_over. The envelope
// carries no carry quote (a quote in every envelope is the cost 1073's TJ-LEAN refuses): the held answer is per character session and
// piece, never past a reload, never another hero's.
//   askCarry(account, cs, piece, opened, done)   asks when one is owed: the panel opened, nothing answered yet, the last ask refused or
//                lost, the hero's record NEWER than the answer (a carry or any press landed), or the purse or Storage moved since it was
//                read (another hero spent them). One at a time, at most one in ASK_EVERY_MS (MOVED_EVERY_MS for what another hero moved,
//                WAIT_MS once refused: the server takes 30 a minute an account). An ask with no answer in LOST_MS is over.
//   carryOf(cs, piece)   { loading, off, why, pieceWhy, work: { needMs, leftMs }, day: { done, max }, targets }
//     loading   nothing answered yet and nothing refused: every Carry over is off
//     off/why   the last ask was refused or lost (`why`: the server's code, or lost): every Carry over is off until the next answer
//     pieceWhy  the server's word on the piece itself (signature, piece_worn, piece_escrowed), or null
//     a target  { base, quote }: quote { ok: true, il, tier, fee, steps, parts: [{ ground, need, have }], traits: [{ id, rank }] as the
//               piece carries them after the move (1379-carry-ranks.sql; [] when the answer names none), gained (ranks), bag, storage } or the server's
//               refusal { ok: false, error, fee?, parts?, short?, il?, tier?, pieceTier? }
//   carryOver(account, cs, piece, target)   ONE hr_carry_over at the fee the server quoted for that target (target.quote.fee), nothing else
//                of the client's. An ok answer IS the character (rule 11: taken, never read again) and drops the held quote; a refusal that
//                carries a fresh quote puts it in the target's place before the words are said, and the hero is re-read once (A20).
// Nothing here works a number out: every fee, count, hour and refusal is the server's.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { goldOf, bankOf } from './item-sections.js';

const ASK_EVERY_MS = 5000;
const MOVED_EVERY_MS = 10000;
const WAIT_MS = 30000;
const LOST_MS = 20000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NAME = /^[a-z0-9_]{1,64}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const id = (v) => (typeof v === 'string' && NAME.test(v) ? v : null);
const newIdem = () => globalThis.crypto.randomUUID();

function partsOf(list) {
  return Array.isArray(list) ? list.filter((x) => isObj(x) && id(x.ground) && count(x.need) !== null)
    .map((x) => Object.freeze({ ground: x.ground, need: x.need, have: count(x.have) ?? 0 })) : [];
}

/* The Traits as the server says the carry leaves them, whole or none. */
function traitsOf(list) {
  const out = Array.isArray(list) ? list.filter((x) => isObj(x) && id(x.id) && Number.isInteger(x.rank) && x.rank >= 1).map((x) => Object.freeze({ id: x.id, rank: x.rank })) : [];
  return Array.isArray(list) && out.length === list.length ? out : [];
}

/* A target's quote as the server sent it, or null. */
function quoteOf(q) {
  if (!isObj(q)) return null;
  const facts = { il: count(q.il), tier: count(q.tier), fee: count(q.fee), steps: count(q.steps), parts: partsOf(q.parts), traits: traitsOf(q.traits), gained: count(q.gained) ?? 0, bag: count(q.bag) ?? 0,
    storage: count(q.storage) ?? 0 };
  if (q.ok === true) return facts.fee === null ? null : Object.freeze({ ok: true, ...facts });
  const short = isObj(q.short) && id(q.short.ground) ? Object.freeze({ ground: q.short.ground, need: count(q.short.need) ?? 0, have: count(q.short.have) ?? 0 }) : null;
  return Object.freeze({ ok: false, error: typeof q.error === 'string' ? q.error : 'refused', ...facts, short, pieceTier: count(q.piece_tier) });
}

function targetsOf(list) {
  const out = [];
  for (const t of Array.isArray(list) ? list : []) {
    const q = isObj(t) && id(t.base) ? quoteOf(t.quote) : null;
    if (q) out.push(Object.freeze({ base: t.base, quote: q }));
  }
  return out;
}

/* character session -> piece id -> what the last answer held ({ list, version, moved }) and the asks (`seq` sent, `took` the newest
   taken: an older ask's answer is never taken over it, `out` the one still out and when it went) */
const HELD = new WeakMap();
const heldOf = (cs, piece) => {
  let m = HELD.get(cs);
  if (!m) { m = new Map(); HELD.set(cs, m); }
  let h = m.get(piece);
  if (!h) { h = { list: null, version: null, moved: null, off: false, why: null, seq: 0, took: 0, out: 0, askedAt: -Infinity }; m.set(piece, h); }
  return h;
};
const versionOf = (cs) => (cs.record && Number.isSafeInteger(cs.record.version) ? cs.record.version : null);
/* what a quote counts that this hero's version does not move with: the account's purse and its Storage */
const movedOf = (cs) => (goldOf(cs) ?? '') + '|' + (bankOf(cs) || []).map((r) => r.id + ':' + r.qty).sort().join(',');
const nowOf = (cs) => (typeof cs.now === 'function' ? cs.now() : Date.now());
const usable = (account, cs, piece) => !!account && !!account.server && !!cs && cs.status !== 'closed' && Number.isInteger(cs.slot) && UUID.test(String(piece));
const whyOf = (ans) => {
  const said = ans && isObj(ans.body) && typeof ans.body.error === 'string' ? ans.body.error : ans && typeof ans.error === 'string' && !/^(network|no_token|http_)/.test(ans.error) ? ans.error : null;
  return said || 'lost';
};

function send(account, cs, piece, h, done) {
  const seq = ++h.seq;
  h.out = seq;
  h.askedAt = nowOf(cs);
  Promise.resolve().then(() => account.server.rpc('hr_carry_quotes', { p_slot: cs.slot, p_piece: piece })).catch(() => null).then((ans) => {
    const b = ans && ans.ok && isObj(ans.body) && ans.body.ok === true && Array.isArray(ans.body.targets) ? ans.body : null;
    const version = b ? count(b.version) : null;
    if (h.out === seq) h.out = 0;
    if (b && seq > h.took && !(h.version !== null && version !== null && version < h.version)) {
      const w = isObj(b.work) ? b.work : {}, d = isObj(b.day) ? b.day : {};
      Object.assign(h, { list: { pieceWhy: typeof b.why === 'string' ? b.why : null, work: { needMs: count(w.need_ms), leftMs: count(w.left_ms) },
        day: { done: count(d.done) ?? 0, max: count(d.max) }, targets: targetsOf(b.targets) }, version, moved: movedOf(cs), off: false, why: null, took: seq });
    } else if (!b && seq === h.seq) {
      h.off = true;
      h.why = whyOf(ans);
    }
    if (done) done();
  });
  return true;
}

/** Ask for `piece`'s quote when one is owed. True when it asked; `done` repaints once the answer is held. */
export function askCarry(account, cs, piece, opened, done) {
  if (!usable(account, cs, piece)) return false;
  const h = heldOf(cs, piece), v = versionOf(cs);
  if (h.out && nowOf(cs) - h.askedAt >= LOST_MS) { h.out = 0; h.off = true; h.why = 'lost'; }
  if (h.out) return false;
  const newer = v !== null && (h.version === null || v > h.version);
  const owed = opened || !h.list || h.off || newer;
  if (!owed && h.moved === movedOf(cs)) return false;
  const wait = h.off ? (h.why === 'lost' ? ASK_EVERY_MS : WAIT_MS) : owed ? ASK_EVERY_MS : MOVED_EVERY_MS;
  return nowOf(cs) - h.askedAt < wait ? false : send(account, cs, piece, h, done);
}

/** `piece`'s quote as the server last answered it; with none yet, no target, and `loading` until it answers or refuses. */
export function carryOf(cs, piece) {
  const m = cs ? HELD.get(cs) : null, h = m ? m.get(piece) : null;
  return h && h.list ? { loading: false, off: h.off, why: h.why, ...h.list }
    : { loading: !(h && h.off), off: true, why: h ? h.why : null, pieceWhy: null, work: { needMs: null, leftMs: null }, day: { done: 0, max: null }, targets: [] };
}

/* A refused press's fresh quote, whole, in the target's place (nothing is merged); an ask sent before the press never takes it back. */
function replaceQuote(cs, piece, base, q) {
  const m = HELD.get(cs), h = m ? m.get(piece) : null, fresh = quoteOf(q);
  if (!h || !h.list || !fresh) return;
  h.list = { ...h.list, targets: h.list.targets.map((t) => (t.base === base ? Object.freeze({ base, quote: fresh }) : t)) };
  h.out = 0;
  h.took = ++h.seq;
}

/** Carry every Trait of `piece` onto `target`'s base at the fee the server quoted for it: ONE hr_carry_over. */
export function carryOver(account, cs, piece, target) {
  const q = target && target.quote;
  if (!account || !account.server || !cs || !UUID.test(String(piece)) || !target || !id(target.base) || !q || q.ok !== true || count(q.fee) === null) {
    return Promise.resolve({ ok: false, error: 'bad_intent' });
  }
  return askVia(cs, 'carry_over', async () => {
    const ans = await account.server.rpc('hr_carry_over', { p_slot: cs.slot, p_piece: piece, p_base: target.base, p_fee: q.fee, p_idem: newIdem() });
    const b = ans && isObj(ans.body) ? ans.body : {};
    if (ans && ans.ok && b.ok === true) {
      const m = HELD.get(cs);
      if (m) m.delete(piece);
      if (cs.status !== 'closed') await cs.load(b);
      return { ok: true };
    }
    if (isObj(b.quote)) replaceQuote(cs, piece, target.base, b.quote);
    const r = refusalOf(ans || {});
    /* the verb's `busy` is the hero's job or pointer (1144), never a save under way, which is what the shared table says of `busy` (a player, 2026-12-26) */
    if (r.error === 'busy') r.error = b.doing === 'trade_job' ? 'trade_job_open' : 'activity_running';
    await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)
    return r;
  });
}
