// ════════════════════════════════════════════════════════════════════════
// src/session/page-away.js — ONE CHARACTER, WHEN THE PAGE GOES AWAY AND COMES BACK.
//
// AccountSession.setPageHidden says when (hidden past SESSION_CONFIG.awayAfterMs; a glance at another tab is nothing). Away: no
// re-read and no pushed frames for a screen nobody sees (the hunt runs on the server regardless; only a pending leave's close
// is still asked: character-session.js _armHuntPoll). Back: the channel again and ONE catch-up, whose answer REPLACES what the
// screen holds (CLAUDE.md §6): a hunter's settle (a start point for the viewed one's live view: its ease is live-link.js's), an
// unviewed hunter's plain read; anyone else's is the one the channel's join asks (character-session.js _onChannel). Unless the
// ACCOUNT batches the return (back, 1183-boot-one-read.sql): every hero but a viewed hunter joins first with its frames held, and ONE
// read after the joins (hr_boot) is every one's catch-up and its push's base (no hr_load each, no rebase each, no whole frame after).
// Old-laptop player 10-31: 64 calls and 1.45 MB in 2 minutes hidden. Timing only: nothing here is read as owned or spent.
// ════════════════════════════════════════════════════════════════════════
import { seed, holdFrames, releaseFrames, takeWhole } from './join-read.js';

/**
 * A view back on screen (a hero switched to, a page shown again) asks its ONE settle. One that brought nothing (over budget, refused, lost)
 * still owes the view a start point: it is asked again as soon as it fits (live-link.js missed), never left to the ordinary poll with the
 * picture standing. @param {any} cs  the CharacterSession
 */
export async function backHello(cs) {
  let took = false;
  try { took = await cs.hello(); } catch (e) { /* the next ask retries */ }
  if (!took && !cs._closed && cs._viewed && cs._huntOpen()) { cs.liveLink.missed(); cs._armHuntPoll(); }
}

/** THE SERVER CAN BE REACHED AGAIN (AccountSession.backOnline): what the screen holds may be from before it was gone, so ONE catch-up, a
    viewed hunter's settle, anyone else's bounded re-read (read-gate.js resync: a network that flickers never floods it). @param {any} cs */
export function backOnline(cs) {
  if (cs._closed || cs._away) return;
  if (cs._huntOpen() && cs._viewed) backHello(cs); else cs.resync();
}

/**
 * @param {object} cs  the CharacterSession  @param {boolean} away
 * @param {boolean} [batched]  back, and the ACCOUNT reads this hero in ONE read after every hero's join (page-away.js back,
 *   1183-boot-one-read.sql): the topic is joined, its frames held for that read, and the join asks nothing. Returns a Promise of whether
 *   the join landed (the account reads the hero, or catches it up here: catchUp), or null when it was caught up at once.
 */
export function pageAway(cs, away, batched) {
  if (cs._closed || cs._away === away) return null;
  cs._away = away;
  if (away) {
    cs._poll.stop();
    cs._armHuntPoll();
    if (cs._retry) { cs._clearTimer(cs._retry); cs._retry = null; }
    cs._dropChannel();
    return null;
  }
  if (batched === true) {
    cs._joinLanded = false;
    const landed = new Promise((done) => { cs._joining = done; });
    holdFrames(cs);
    if (cs.connect()) return landed;
    cs._joining = null;
    releaseFrames(cs);
  }
  catchUp(cs, cs.connect());
  return null;
}

/**
 * BACK ON SCREEN, ONE READ for the account's heroes (AccountSession.setPageHidden): every hero but a viewed hunter (`viewedHunter`: its own
 * settle is its catch-up and its live start point) joins first with its frames held; then ONE hr_boot for every hero whose join landed in
 * joinWaitMs, each answer that hero and its push's base (seeded). A hero whose join did not land, or whose read did not come, catches up
 * by itself. @param {any} account  the AccountSession @param {(cs: any) => boolean} viewedHunter
 */
export async function back(account, viewedHunter) {
  const joins = [];
  for (const cs of account._chars.values()) {
    const p = cs.setAway(false, !viewedHunter(cs));
    if (p) joins.push([cs, p]);
  }
  if (!joins.length) return;
  const set = account._timers.setTimer || ((fn, ms) => setTimeout(fn, ms));
  const bound = new Promise((done) => set(() => done(false), account.config.joinWaitMs));
  const landed = [], alone = [];
  for (const [cs, ok] of await Promise.all(joins.map(([cs, p]) => Promise.race([p, bound]).then((ok) => [cs, ok === true])))) {
    if (ok && !account._away && !account._ending) landed.push(cs); else backAlone(cs, (x) => alone.push(x));
  }
  if (alone.length) account._together.ask(alone);   // one read, not one each
  if (!landed.length) return;
  await account._together.woken(landed);   // together.js: a slow read holds nobody's frames for long
}

/** THE ACCOUNT'S ONE READ CAME for a batched hero (back): `body` is the hero (hr_boot's answer for it) and, `seeded`, its
    push's base (CharacterSession.seed); the frames held since its join go in after it. No body (the read did not come, the hero is gone):
    it catches up by itself, its join already landed (so in town one hello now). @param {any} cs @param {any} body @param {boolean} seeded */
export function backRead(cs, body, seeded) {
  if (cs._closed) return false;
  if (!(body && body.ok === true && takeWhole(cs, body))) { releaseFrames(cs); catchUp(cs, false); return false; }
  if (seeded) seed(cs, body);   // the server's memo is this copy, whatever the record holds
  releaseFrames(cs);
  cs._armHuntPoll();
  return true;
}

/** A batched hero whose join did not land in time (or the page went away again): it catches up by itself, and its join, when it lands,
    asks as any join does (a rebase, and in town one hello). @param {any} cs @param {(cs: any) => void} [read]  its plain read, asked with the others' */
export function backAlone(cs, read) {
  const pending = !!cs._joining;
  cs._joining = null;
  releaseFrames(cs);
  /* landed after the wait (it asked nothing then): the join's own asks, now */
  if (!pending && cs._joinLanded) { cs._joinLanded = false; cs._rebase(); catchUp(cs, false, read); } else catchUp(cs, true, read);
}

/** BACK ON SCREEN, ONE HERO'S OWN CATCH-UP: a viewed hunter's settle (its live start point), an unviewed hunter's plain read, and in
    town the hello its join asks (or one now when it has no join to ask it: `joined` false). @param {any} cs @param {boolean} joined @param {(cs: any) => void} [read] */
export function catchUp(cs, joined, read = (x) => { x.load(); }) {
  if (cs._closed || cs._away) return;
  if (cs._huntOpen()) { if (cs._viewed) backHello(cs); else read(cs); cs._armHuntPoll(); } else if (!joined) cs.hello();
}
