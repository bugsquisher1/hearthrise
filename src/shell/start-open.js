// ════════════════════════════════════════════════════════════════════════
// src/shell/start-open.js — THE WINDOWS A PLAYER FINDS OPEN, AND THE PICK THAT KEEPS ONE SHUT.
//
// Tyler 2026-10-22: "Chat window: resizable, opens by default at the bottom-left". A catalogue row with
// `startsOpen` (src/data/shell-windows.js: Chat) opens at its home as the shell mounts on desktop
// (window-manager.js openAtStart) while its player switch (src/session/player-switch.js) is on, which it is
// for a player who never closed it; a row with a small form (`peek`, 8b.4: Chat starts small) is off until the
// player first opens it. The player's own close turns the switch off and their next open turns it
// on again (window-manager.js keep), one pick { on, at } for every open hero, so a reload or another hero's
// screen keeps it shut. Display state in the residue (CLAUDE.md §6): it gates and spends nothing.
//
//   startShut(ctx, row)        is this startsOpen row shut by the player's pick?
//   keepStart(ctx, row, open)  the player opened or closed it: their pick, written only when it changes
//   createHomeAside(of, later) a home window never stands over the fight by itself (QA pass 9, 10): in a hunt one the player has not opened steps
//                              aside (shut, not their pick) and comes back at its home in town; one the player opened stays, hunt after hunt,
//                              unless its home has no room (a four-seat party panel over it): then only one opened in this hunt stands
// ════════════════════════════════════════════════════════════════════════
import { switchOn, setSwitch } from '../session/player-switch.js';
import { serverNowOf } from '../session/hunt-sections.js';
import { peersOf } from './settings-model.js';

/* A startsOpen row's switch: its residue field, on until the player closes it; a row with a small form (`peek`: Chat, 8b.4) starts in it,
   shut until the player opens it. */
const switchOf = (row) => ({ field: row.startsOpen, defaultOn: !row.peek });

/** Is this startsOpen row shut by the player's pick (any open hero's newest)? */
export function startShut(ctx, row) {
  return !!row && !!row.startsOpen && !switchOn(peersOf(ctx), switchOf(row));
}

/** The player opened (`open` true) or closed a startsOpen row: one pick into every open hero, only when it changes. True when kept. */
export function keepStart(ctx, row, open) {
  if (!row || !row.startsOpen) return false;
  const heroes = peersOf(ctx), sw = switchOf(row);
  if (switchOn(heroes, sw) === (open === true)) return false;
  return setSwitch(heroes, sw, open === true, serverNowOf(ctx.character));
}

/* The startsOpen row the player opened themselves, by account: it stays in every hunt and on every hero's screen until they shut it. */
const ASKED = new WeakMap();

/**
 * NEVER OVER THE FIGHT BY ITSELF (QA pass 9: beside a four-seat party at 1440x900 the Chat open at start slid into the middle of the hunt;
 * QA pass 10: in a solo hunt it stood over monsters at every size). In a hunt only a Chat the player opened (Enter, its icon) stands. Opening or
 * shutting it there is about that hunt: the pick that keeps it in town is left as it is.
 * @param {() => {ctx: object, wm: any}} of   the shell's context and window manager (both made after this)
 * @param {(fn: () => void) => void} later    after the layout pass that asked
 * @param {() => boolean} fighting            a hunt is running on this screen
 */
export function createHomeAside(of, later, fighting) {
  let out = '', quiet = false, was = false, now = '';   // now: the row the player opened in this hunt
  const key = () => of().ctx.account || of().ctx;
  return {
    /** The player opened or shut a startsOpen row (window-manager.js keep); the shell's own setting aside is no pick. */
    keep(id, open) {
      if (quiet) return;
      if (open) ASKED.set(key(), id); else ASKED.delete(key());
      now = open && was ? id : '';
      const { ctx, wm } = of();
      out = !open && was && !startShut(ctx, wm.row(id)) ? id : '';
      if (!was) keepStart(ctx, wm.row(id), open);
    },
    /** The shell comes up on a running hunt: is this row to wait for town? */
    waits(row) {
      if (!fighting() || ASKED.get(key()) === row.id) return false;
      out = row.id;
      return true;
    },
    /** Each layout pass: back in town what stepped aside opens again, unless the player shut it. */
    pass(hunting) {
      if (hunting === was) return;
      was = hunting;
      now = '';
      if (!hunting && out) { out = ''; later(() => of().wm.openAtStart((row) => startShut(of().ctx, row))); }
    },
    /** A home window in a hunt: true when it steps aside. Only one that opens by itself does (Chat): one the player opened (a creature's
        facts), asked for or is typing in stands where it finds room. `cramped`: its home column has no room for it (QA pass 15, 1366x768
        with four seats, it slid into the middle of the fight for the whole hunt): then a Chat opened before this hunt steps aside too;
        one opened in it stands at the far end of the bar's row, never beside the panel over the fight (QA pass 16: hud.js homeAt
        with no slide in a hunt), the player's own pick, until they shut it. */
    steps(id, typing, cramped = false) {
      const { wm } = of();
      if (typing) { ASKED.set(key(), id); now = id; }
      if (!wm.row(id).startsOpen || now === id || (ASKED.get(key()) === id && !cramped)) return false;
      if (out !== id) { out = id; later(() => { quiet = true; try { wm.close(id); } finally { quiet = false; } }); }
      return true;
    },
  };
}
