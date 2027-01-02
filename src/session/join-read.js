// ════════════════════════════════════════════════════════════════════════
// src/session/join-read.js — THE TOPICS FIRST, THEN ONE READ (supabase/migrations/1183-boot-one-read.sql).
//
// A hero's push topic carries every frame committed after its join. So a read that leaves AFTER the join loses nothing to it, and when
// the server makes that read the push's base (hr_hero_seed: its memo is the copy the read handed), the join asks nothing (no hello, no
// rebase) and the next frame is a delta on it. Two moments use it, each ONE request for every hero (hr_boot):
//   prejoin(account, slots)   a reload: the heroes the tab reopens have their topics joined before the start read leaves; their frames wait
//                             in a `pre` until the hero opens on that read (adopt); a topic slower than joinWaitMs is left out of the read
//   openSeats(account, cs)    this account's heroes in the party that the page has not opened, opened
//   back (page-away.js)       a page shown again: every hero but a viewed hunter (its own settle is its catch-up and its live start
//                             point) joins first with its frames held, then ONE hr_boot for every hero whose join landed
// and, on one CharacterSession: seed (the push's base), holdFrames / releaseFrames, adopt (a topic joined for it before its first read).
// The frame rule they keep (character-session.js onFrame): a frame at or under the seeded version was framed before the read, so it is no
// news and never the base. Timing and bookkeeping only: every number shown is still the server's answer (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { frameTopic } from './frame-channel.js';
import { frameOfDelta } from './envelope.js';
import { SESSION_CONFIG } from './config.js';
import { readSent, readAnswered } from './offer-view.js';
import { partyPeopleOf } from './party-sections.js';

/* The most frames held for one hero while its read is out (a few a tick); past it the newest are dropped (a later frame restates them). */
const HELD_MAX = 32;

/** That read set the push's base to `env` (hr_boot `seeded`): the next frame is a delta on it, and one at or under its version is no news.
    `env` is the server's own object, never an aged copy. @param {any} cs @param {any} env */
export function seed(cs, env) {
  if (cs._closed || !env || typeof env !== 'object' || !Number.isSafeInteger(env.version)) return false;
  if (cs._kept && cs._chain && cs._chain.version > env.version) return false;   // the push has gone on from a newer copy meanwhile
  cs._chain = env; cs._seededV = env.version;
  return true;
}

/** The account reads this hero now: its frames wait for that answer (releaseFrames), so none is judged against the copy held before it. */
export function holdFrames(cs) { if (!cs._closed && !cs._held) cs._held = []; }
export function releaseFrames(cs) { const held = [...(cs._held || []), ...(cs._kept || [])]; cs._held = cs._kept = null; for (const m of held) cs.onFrame(m); }
/** THE READ IS SLOW (SESSION_CONFIG.heldMs): what can be shown goes in now, and from here on each frame as it comes. A change built on the copy
    that read is bringing waits for it (kept), and the server is asked to push the next one whole. */
export function thawFrames(cs) {
  if (cs._closed || !cs._held) return;
  const held = cs._held;
  cs._held = null; cs._kept = [];
  for (const m of held) cs.onFrame(m);
  cs._rebase();
}
/** A frame that waits (CharacterSession.onFrame): one that came while the account's read was out is kept for releaseFrames; one at or under
    the seeded version was framed before that read, so it is no news and never the push's base again. True when the frame waits. */
export function frameWaits(cs, msg) {
  if (cs._held) { if (cs._held.length < HELD_MAX) cs._held.push(msg); return true; }
  if (cs._seededV !== null && msg && Number.isSafeInteger(msg.frame) && msg.frame <= cs._seededV) { cs.lastVerdict = 'before_seed'; return true; }
  if (cs._kept && msg && msg.t === 'delta' && frameOfDelta(cs._chain, msg) === null) { if (cs._kept.length < HELD_MAX) cs._kept.push(msg); cs._rebase(); return true; }
  return false;
}

/** A WRITE'S OWN ENVELOPE for this hero (rule 11: a party's Start, `envelopes` by slot; a return's read): applied like a load. True when it
    is the record now or the record already holds a newer version; false when it is no envelope (the caller reads). */
export function takeWhole(cs, env) {
  if (cs._closed) return false;
  return cs._take(env, 'load') || cs.lastVerdict === 'stale';
}

/** A join the account waits on (page-away.js back): told whether it landed, and a landed one asks nothing (its one read is the hero's
    catch-up and its push's base). True when this status was that join's landing. */
export function joinedFor(cs, st) {
  const joining = cs._joining;
  if (!joining) return false;
  if (st === 'OFFLINE') { cs._lost = true; return true; }   // the whole line is down, as on a page back from sleep: this topic joins with it (channel-for.js)
  cs._joining = null;
  joining(st === 'SUBSCRIBED');
  if (st !== 'SUBSCRIBED') return false;
  cs._attempt = 0; cs._lost = false; cs._joinLanded = true;
  return true;
}

/** Ask the server to push this hero's next frame whole (hr_frame_rebase, 1076-frame-delta.sql): a join not covered by a seeded read, a delta
    with no copy to build on. At most once a frameRebaseMs (the deltas still in flight find no copy either). Nothing waits on it. */
export function askWholeFrame(cs) {
  if (cs._closed || !cs._server.rpc || cs._now() - cs._rebasedAt < SESSION_CONFIG.frameRebaseMs) return;
  cs._rebasedAt = cs._now();
  const server = cs._server;   // the session's own link (catch-up.js over server.js)
  Promise.resolve().then(() => server.rpc('hr_frame_rebase', { p_slot: cs.slot })).catch(() => { /* the next delta asks again */ });
}

/** The hero closes: nothing is held for it, and a join the account waits on is told it did not land. */
export function dropJoin(cs) {
  cs._held = cs._kept = null;
  if (cs._joining) { const joining = cs._joining; cs._joining = null; joining(false); }
}

/** A topic the account joined for this hero before its first read: its frames go in now, in order, on that read's record. `first`: the join
    landed before the read left, so the join asks nothing; else it is a join like any other (_onChannel: a rebase, and in town a hello). */
export function adopt(cs, pre, first) {
  if (cs._closed || cs._leave || !pre || typeof pre.leave !== 'function') return false;
  if (pre.failed) { try { pre.leave(); } catch (e) { /* already gone */ } return cs.connect(); }
  cs._leave = pre.leave;
  pre.target = cs;
  for (const m of pre.frames.splice(0)) cs.onFrame(m);
  if (pre.joined && first !== true) cs._onChannel('SUBSCRIBED');
  return true;
}

/** THE PAGE'S START READ (AccountSession.roster): with `open` ({ slots, view }: a reload's heroes and the one it shows) their topics and the
    social topics join first (the social side's JoinGate), then ONE hr_boot naming the joined heroes. Resolves { ans, joined, view }. */
export async function startRead(account, open) {
  const want = open && Array.isArray(open.slots) ? open.slots.filter((s) => Number.isInteger(s) && s >= 0 && s <= account.config.maxSlot) : [];
  const view = want.length && Number.isInteger(open.view) ? open.view : null;
  const social = account.social;
  let joined = [];
  if (want.length) {
    if (social && typeof social.prejoin === 'function') social.prejoin();
    joined = await prejoin(account, want);
    if (social && typeof social.reading === 'function') social.reading();
  }
  const ans = await account.server.rpc('hr_boot', { p_slots: joined, p_view: view, p_roster: true });
  /* the offers it carried are the account's one view now (offer-view.js), before any hero opens: the arrival watch reads none then */
  const offers = ans && ans.ok && ans.body && ans.body.social ? ans.body.social.offers : null;
  if (offers && offers.ok === true) readAnswered(account, readSent(account), offers);
  return { ans, joined, view };
}

const setOf = (account) => account._timers.setTimer || ((fn, ms) => setTimeout(fn, ms));

/** The topics of `slots` joined now, before the start read leaves. Resolves with the slots whose topic joined within joinWaitMs. A topic no
    hero adopts is left once the read could no longer open one (dropPre). @param {any} account @param {number[]} slots */
export function prejoin(account, slots) {
  if (!account._channel || account._ending) return Promise.resolve([]);
  const set = setOf(account), cfg = account.config;
  const waits = [];
  for (const slot of Array.from(new Set(slots)).slice(0, cfg.maxConcurrentCharacters)) {
    const topic = account._chars.has(slot) || account._pre.has(slot) ? null : frameTopic(account.userId, slot);
    if (!topic) continue;
    const pre = { frames: [], joined: false, failed: false, target: null, leave: null };
    account._pre.set(slot, pre);
    waits.push(new Promise((done) => {
      pre.leave = account._channel(topic, (m) => {
        if (m && m.t === 'nudge') { account._nudged(slot); return; }   // a party nudge is no frame (2027-02-11-party-nudge.sql)
        if (pre.target) pre.target.onFrame(m); else if (pre.frames.length < HELD_MAX) pre.frames.push(m);
      }, (st) => {
        if (pre.target) { pre.target._onChannel(st); return; }
        if (st === 'SUBSCRIBED') { pre.joined = true; done(slot); }
        else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { pre.failed = true; done(null); }
      });
    }));
    set(() => dropPre(account, slot, pre), cfg.joinWaitMs + cfg.rosterReadFreshMs);
  }
  if (!waits.length) return Promise.resolve([]);
  const bound = new Promise((done) => set(() => done(null), cfg.joinWaitMs));
  return Promise.all(waits.map((w) => Promise.race([w, bound]))).then((r) => r.filter((s) => s !== null));
}

/** A topic joined for a hero that never opened on its read: left. @param {any} account @param {number} slot @param {any} pre */
export function dropPre(account, slot, pre) {
  if (account._pre.get(slot) !== pre) return;
  account._pre.delete(slot);
  if (!pre.target) { try { pre.leave(); } catch (e) { /* already gone */ } }
}

/** This account's heroes seated beside `cs` that this page has not opened, opened: a reload opens only the tab's own, and what a press does for "your heroes here"
    passed over the rest (the 50-party audit's 92: Leave Party left the leader in a friend's party). */
export async function openSeats(account, cs) {
  const shut = new Set(typeof account.notOpen === 'function' ? account.notOpen().map((r) => r.slot) : []);
  for (const x of partyPeopleOf(cs).values()) if (x.id === account.userId && shut.has(x.slot)) await account.open(x.slot);
}
