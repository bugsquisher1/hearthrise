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
import { holdFrames, releaseFrames } from './join-read.js';
import { backRead } from './page-away.js';

/** @param {any} account  the AccountSession @param {{ setTimer: Function, now: () => number }} o */
export function createTogether(account, o) {
  let due = null, lastBack = -Infinity;   // slot -> the hero waiting for this gathering's read
  const live = (cs) => cs.status !== 'closed' && !cs._away && !account._ending;
  /* the hero on screen in a hunt reads itself: its live fight goes on from its own settle, and its frames are not held */
  const watched = (cs) => cs._viewed && cs._huntOpen();

  async function read(all) {
    const heroes = all.filter(([cs]) => live(cs) && !watched(cs));
    for (const [cs, back] of all) if (!live(cs) || watched(cs)) { releaseFrames(cs); if (live(cs)) { if (back) cs._rebase(); cs.load(); } }
    if (heroes.length === 1 && !heroes[0][1]) { heroes[0][0].load(); return; }
    if (!heroes.length) return;
    for (const [cs] of heroes) holdFrames(cs);
    let boot = null;
    try { boot = bootOf(await account.server.rpc('hr_boot', { p_slots: heroes.map(([cs]) => cs.slot), p_view: null, p_roster: false }), account.config); } catch (e) { /* each catches up by itself */ }
    for (const [cs, back] of heroes) {
      if (cs._away) { releaseFrames(cs); continue; }   // hidden meanwhile: its return reads it (page-away.js back)
      const ans = boot ? boot.answerOf(cs.slot) : null;
      const seeded = !!boot && boot.seeded.has(cs.slot);
      backRead(cs, ans ? ans.body : null, seeded);
      if (back && !seeded && live(cs)) cs._rebase();   // the server pushes on from a frame this page never had: the next one comes whole
    }
  }

  function gather(cs) {
    if (!due) {
      const mine = due = new Map();
      o.setTimer(() => { due = null; read(Array.from(mine.values())).catch(() => {}); }, SESSION_CONFIG.togetherMs);
    }
    holdFrames(cs);   // a change pushed since its line came back has no copy to build on yet
    due.set(cs.slot, [cs, true]);
  }

  return Object.freeze({
    /** These heroes were told to read themselves, now. @param {any[]} list */
    ask: (list) => { read(list.map((cs) => [cs, false])).catch(() => {}); },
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
