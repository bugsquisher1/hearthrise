// ════════════════════════════════════════════════════════════════════════
// src/session/together.js — SEVERAL HEROES TOLD TO READ AT ONCE ARE ONE READ.
//
// A push line that dropped and came back, a hunt's end, a party changed on another device: each told every hero of the account in the same
// instant, and each read itself whole, with a rebase of its push beside it. They leave
// as ONE hr_boot, each hero's answer its catch-up and its push's base (page-away.js backRead), its frames held meanwhile.
// One hero alone reads itself as ever. A read that did not come: each catches up by itself, in turn (one-load.js).
// ════════════════════════════════════════════════════════════════════════
import { SESSION_CONFIG } from './config.js';
import { bootOf } from './boot-read.js';
import { seed, holdFrames, releaseFrames, thawFrames } from './join-read.js';
import { backRead, backOnline } from './page-away.js';

/** @param {any} account  the AccountSession @param {{ setTimer: Function, clearTimer: Function, now: () => number }} o */
export function createTogether(account, o) {
  let due = null, lastBack = -Infinity, lastOnline = -Infinity;   // slot -> the hero waiting for this gathering's read
  const live = (cs) => cs.status !== 'closed' && !cs._away && !account._ending;
  /* the hero on screen in a hunt reads itself: its live fight goes on from its own settle, and its frames are not held */
  const watched = (cs) => cs._viewed && cs._huntOpen();

  /* resolves when every one of them has read; a hero read by itself is waited for too */
  async function read(all, pressed = false) {
    const more = [];
    const heroes = all.filter(([cs]) => live(cs) && !watched(cs));
    for (const [cs, back] of all) if (!live(cs) || watched(cs)) { releaseFrames(cs); if (live(cs)) { if (back) cs._rebase(); more.push(cs.load()); } }
    if (heroes.length === 1 && !heroes[0][1]) { more.push(heroes[0][0].load()); heroes.length = 0; }
    if (!heroes.length) { await Promise.all(more); return; }
    for (const [cs] of heroes) holdFrames(cs);
    let had = heroes.map(([cs]) => cs.record);   // as this read leaves
    let boot = null, came = false;
    /* no hero stands still for a slow read (join-read.js thawFrames) */
    const slow = o.setTimer(() => { if (!came) for (const [cs] of heroes) if (!cs._away) thawFrames(cs); }, SESSION_CONFIG.heldMs);
    try { boot = bootOf(await account.server.rpc('hr_boot', { p_slots: heroes.map(([cs]) => cs.slot), p_view: null, p_roster: false },
      { leaving: () => { had = heroes.map(([cs]) => cs.record); } }), account.config); } catch (e) { /* each catches up by itself */ }
    came = true; o.clearTimer(slow);
    heroes.forEach(([cs, back], i) => {
      try {
        if (cs._away) { if (pressed) more.push(cs.load()); return; }   // hidden meanwhile: its return reads it (page-away.js back), but a press waits for it now
        const ans = boot ? boot.answerOf(cs.slot).body : null, seeded = !!boot && boot.seeded.has(cs.slot), late = !!cs._kept;
        /* another read landed on it meanwhile, at the version this one carries: which is newer nobody can say, so it is read again */
        const crossed = !!ans && !!cs.record && cs.record !== had[i] && ans.version === cs.record.version;
        const waits = Math.max(0, ...[...(cs._held || []), ...(cs._kept || [])].map((m) => (m && Number.isSafeInteger(m.frame) ? m.frame : 0)));
        if (crossed) { if (seeded) seed(cs, ans); releaseFrames(cs); if (live(cs)) more.push(cs.load()); } else backRead(cs, ans, seeded);
        if ((late || (back && !seeded)) && live(cs)) cs._rebase();   // the push goes on from a frame this page never had
        if (!crossed && ans && live(cs) && cs.record && cs.record.version < waits) more.push(cs.load());   // a change with no copy to build on: no later frame says it again
      } catch (e) { /* its frames still go in, and the others' */ } finally { releaseFrames(cs); }
    });
    await Promise.all(more);
  }

  function gather(cs) {
    if (!due) {
      const mine = due = new Map();
      o.setTimer(() => { due = null; read(Array.from(mine.values())).catch(() => {}); }, SESSION_CONFIG.togetherMs);
    }
    holdFrames(cs);   // a change pushed since its line came back has no copy to build on yet
    due.set(cs.slot, [cs, true]);
  }

  /* the first press reads at once; those that follow while that read is out are one read more */
  const owed = new Set(); let out = false;
  function pay() {
    out = true;
    const list = Array.from(owed); owed.clear();
    read(list.map((cs) => [cs, false])).catch(() => {}).then(() => { if (owed.size) o.setTimer(pay, SESSION_CONFIG.nudgeMs); else out = false; });
  }

  return Object.freeze({
    /** Something these heroes show was changed by another's press: at most one read out and one owed. @param {any[]} list */
    soon: (list) => { for (const cs of list) owed.add(cs); if (!out && owed.size) pay(); },
    /** The heroes whose join landed as the page came back (page-away.js back). @param {any[]} list */
    woken: (list) => read(list.map((cs) => [cs, true])),
    /** These heroes were told to read themselves, now. Resolves when they have. @param {any[]} list */
    ask: (list) => read(list.map((cs) => [cs, false]), true).catch(() => {}),
    /** The server can be reached again: one read for every hero not watched, whose settle is its own. A network that flickers: each hero's own
        bounded re-read (page-away.js backOnline). @param {any[]} list */
    online: (list) => {
      const close = o.now() - lastOnline < SESSION_CONFIG.resyncMaxMs, one = close ? [] : list.filter((cs) => live(cs) && !watched(cs));
      if (one.length > 1) { lastOnline = o.now(); read(one.map((cs) => [cs, false])).catch(() => {}); }
      for (const cs of list) if (one.length < 2 || !one.includes(cs)) backOnline(cs);
    },
    /** This hero's push line is back after a loss. False when it catches up by itself: watched in its hunt, or a line that keeps dropping
        (read-gate.js resync bounds that). */
    rejoined: (cs) => {
      if (watched(cs) || !live(cs)) return false;
      if (!due && o.now() - lastBack < SESSION_CONFIG.resyncMaxMs) return false;
      if (!due) lastBack = o.now();
      gather(cs);
      return true;
    },
  });
}
