// ════════════════════════════════════════════════════════════════════════
// src/session/page-away.js — ONE CHARACTER, WHEN THE PAGE GOES AWAY AND COMES BACK.
//
// AccountSession.setPageHidden says when (hidden past SESSION_CONFIG.awayAfterMs; a glance at another tab is nothing). Away: no
// re-read and no pushed frames for a screen nobody sees (the hunt runs on the server regardless; only a pending leave's close
// is still asked: character-session.js _armHuntPoll). Back: the channel again and ONE catch-up, whose answer REPLACES what the
// screen holds (CLAUDE.md §6): a hunter's settle (a start point for the viewed one's live view: its ease is live-link.js's), an
// unviewed hunter's plain read; anyone else's is the one the channel's join asks (character-session.js _onChannel). Unless the
// ACCOUNT batches the return (AccountSession._back, 1181-boot-one-read.sql): every hero but a viewed hunter joins first with its frames
// held, and ONE read after the joins is every one's catch-up and its push's base (no hr_load each, no rebase each, no whole frame after).
// Old-laptop player 10-31: 64 calls and 1.45 MB in 2 minutes hidden. Timing only: nothing here is read as owned or spent.
// ════════════════════════════════════════════════════════════════════════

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
 * @param {boolean} [batched]  back, and the ACCOUNT reads this hero in ONE read after every hero's join (AccountSession._back,
 *   1181-boot-one-read.sql): the topic is joined, its frames held for that read, and the join asks nothing. Returns a Promise of whether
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
    cs.holdFrames();
    if (cs.connect()) return landed;
    cs._joining = null;
    cs.releaseFrames();
  }
  catchUp(cs, cs.connect());
  return null;
}

/** THE ACCOUNT'S ONE READ CAME for a batched hero (AccountSession._back): `body` is the hero (hr_boot's answer for it) and, `seeded`, its
    push's base (CharacterSession.seed); the frames held since its join go in after it. No body (the read did not come, the hero is gone):
    it catches up by itself, its join already landed (so in town one hello now). @param {any} cs @param {any} body @param {boolean} seeded */
export function backRead(cs, body, seeded) {
  if (cs._closed) return false;
  if (!(body && body.ok === true && cs.take(body))) { cs.releaseFrames(); catchUp(cs, false); return false; }
  if (seeded) cs.seed(body);   // the server's memo is this copy, whatever the record holds
  cs.releaseFrames();
  cs._armHuntPoll();
  return true;
}

/** A batched hero whose join did not land in time (or the page went away again): it catches up by itself, and its join, when it lands,
    asks as any join does (a rebase, and in town one hello). @param {any} cs */
export function backAlone(cs) {
  const pending = !!cs._joining;
  cs._joining = null;
  cs.releaseFrames();
  /* landed after the wait (it asked nothing then): the join's own asks, now */
  if (!pending && cs._joinLanded) { cs._joinLanded = false; cs._rebase(); catchUp(cs, false); } else catchUp(cs, true);
}

/** BACK ON SCREEN, ONE HERO'S OWN CATCH-UP: a viewed hunter's settle (its live start point), an unviewed hunter's plain read, and in
    town the hello its join asks (or one now when it has no join to ask it: `joined` false). @param {any} cs @param {boolean} joined */
export function catchUp(cs, joined) {
  if (cs._closed || cs._away) return;
  if (cs._huntOpen()) { if (cs._viewed) backHello(cs); else cs.load(); cs._armHuntPoll(); } else if (!joined) cs.hello();
}
