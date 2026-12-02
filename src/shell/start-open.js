// ════════════════════════════════════════════════════════════════════════
// src/shell/start-open.js — THE WINDOWS A PLAYER FINDS OPEN, AND THE PICK THAT KEEPS ONE SHUT.
//
// Tyler 2026-10-22: "Chat window: resizable, opens by default at the bottom-left". A catalogue row with
// `startsOpen` (src/data/shell-windows.js: Chat) opens at its home as the shell mounts on desktop
// (window-manager.js openAtStart) while its player switch (src/session/player-switch.js) is on, which it is
// for a player who never closed it. The player's own close turns the switch off and their next open turns it
// on again (window-manager.js keep), one pick { on, at } for every open hero, so a reload or another hero's
// screen keeps it shut. Display state in the residue (CLAUDE.md §6): it gates and spends nothing.
//
//   startShut(ctx, row)        is this startsOpen row shut by the player's pick?
//   keepStart(ctx, row, open)  the player opened or closed it: their pick, written only when it changes
//   createHomeAside(of, later) a home window never stands over the fight by itself (QA pass 9): with no room in its column in a hunt, one the player
//                              has not opened in that hunt steps aside (shut, not their pick) and comes back at its home in town
// ════════════════════════════════════════════════════════════════════════
import { switchOn, setSwitch } from '../session/player-switch.js';
import { serverNowOf } from '../session/hunt-sections.js';
import { peersOf } from './settings-model.js';

/* A startsOpen row's switch: its residue field, on until the player closes it. */
const switchOf = (row) => ({ field: row.startsOpen, defaultOn: true });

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

/**
 * NEVER OVER THE FIGHT BY ITSELF (QA pass 9: beside a four-seat party at 1440x900 the Chat open at start slid into the middle of the hunt).
 * Opened in the hunt (Enter, its icon) it stands where its column has no room, as the player asked; a new hunt asks again.
 * @param {() => {ctx: object, wm: any}} of   the shell's context and window manager (both made after this)
 * @param {(fn: () => void) => void} later    after the layout pass that asked
 */
export function createHomeAside(of, later) {
  let asked = '', out = '', quiet = false, was = false;
  return {
    /** The player opened or shut a startsOpen row (window-manager.js keep); the shell's own setting aside is no pick. */
    keep(id, open) {
      if (quiet) return;
      asked = open ? id : '';
      out = '';
      keepStart(of().ctx, of().wm.row(id), open);
    },
    /** Each layout pass: a new hunt forgets what was asked; back in town what stepped aside opens again, unless the player shut it. */
    pass(hunting) {
      if (hunting === was) return;
      was = hunting;
      if (hunting) asked = '';
      else if (out) { out = ''; later(() => of().wm.openAtStart((row) => startShut(of().ctx, row))); }
    },
    /** This home window has no room in its column: true when it steps aside. Only a window that opens by itself does (Chat): one the player
        opened (a creature's facts), or asked for in this hunt, stands where it finds room. */
    steps(id) {
      const { wm } = of();
      if (asked === id || !wm.row(id).startsOpen) return false;
      if (out !== id) { out = id; later(() => { quiet = true; try { wm.close(id); } finally { quiet = false; } }); }
      return true;
    },
  };
}
