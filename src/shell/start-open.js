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
//   standing(wm, layer)        the windows the player has open now, each with its tab and where it was dragged
//   standAgain(wm, was, may)   ...opened again on the hero switched to (2026-12-18: a press on another hero's tab shut every window)
//   shutAsk(ctx, id)           may the player's press shut this window now? (?ui=iron) one with unsaved changes asks first and stays
//   createHomeAside(of, later) a home window never stands over the fight by itself (QA pass 9, 10): in a hunt one the player has not opened steps
//                              aside (shut, not their pick) and comes back at its home in town; one the player opened stays, hunt after hunt,
//                              unless its home has no room (a four-seat party panel over it): then only one opened in this hunt stands
// ════════════════════════════════════════════════════════════════════════
import { switchOn, setSwitch } from '../session/player-switch.js';
import { huntOf, serverNowOf } from '../session/hunt-sections.js';
import { peersOf } from './settings-model.js';
import { uiIron } from '../render/ui-skin.js';
import { mayShutSlot } from './bar-draft.js';
import { laterParts } from '../session/quest-sections.js';

/* A startsOpen row's switch: its residue field, on until the player closes it; a row with a small form (`peek`: Chat, 8b.4) starts in it,
   shut until the player opens it. The new interface's Chat (?ui=iron) is a small see-through box, so there it starts open,
   once First Steps is done (src/data/quests.js HUD_FROM). */
const switchOf = (row, ctx) => ({ field: row.startsOpen, defaultOn: !row.peek || (!!ctx && uiIron(ctx.doc) && !laterParts(peersOf(ctx)).includes('chat')) });

/** Is this startsOpen row shut by the player's pick (any open hero's newest)? */
export function startShut(ctx, row) {
  return !!row && !!row.startsOpen && !switchOn(peersOf(ctx), switchOf(row, ctx));
}

/** The player opened (`open` true) or closed a startsOpen row: one pick into every open hero, only when it changes. True when kept. */
export function keepStart(ctx, row, open) {
  if (!row || !row.startsOpen) return false;
  const heroes = peersOf(ctx), sw = switchOf(row, ctx);
  if (switchOn(heroes, sw) === (open === true)) return false;
  return setSwitch(heroes, sw, open === true, serverNowOf(ctx.character));
}

/* the windows that hold changes until they are saved: may each shut on this hero? One whose code loads at its first open says so then. */
const ASKS = new Map([['configure-action', mayShutSlot]]);
export const askBeforeShut = (id, may) => { ASKS.set(id, may); };

/** May the player's press (Esc, the X, the window's key) shut `id` now? One with a change not saved asks, Save or Discard, and stays. */
export function shutAsk(ctx, id) {
  if (!ASKS.has(id) || !uiIron(ctx.doc) || !ctx.character || ASKS.get(id)(ctx.character)) return true;
  ctx.refresh(id);
  return false;
}

/* Windows about one hunt or one thing picked, which the next hero has not picked: they stay behind. A modal and a startsOpen row have rules of their own. */
const OWN = new Set(['hunt-summary', 'monster']);

/** The windows open now, the oldest first: [{ id, tab, at }], `tab` the one shown (data-tab) or null, `at` { x, y } for one dragged off the dock. */
export function standing(wm, layer) {
  return wm.layout().filter((w) => !w.leaving && !w.modal && !OWN.has(w.id) && !wm.row(w.id).startsOpen).map((w) => {
    const tab = layer.querySelector('[data-hs-win="' + w.id + '"] [role="tab"][data-tab][aria-selected="true"]');
    return { id: w.id, tab: tab && tab.getAttribute('data-tab'), at: w.docked || !Number.isFinite(w.y) ? null : { x: w.x, y: w.y } };
  });
}

/** Open them again on another hero's shell; `may(id)`: does that hero have this window? */
export function standAgain(wm, was, may) {
  for (const w of was) {
    if (!may(w.id)) continue;
    if (w.tab) wm.openTab(w.id, w.tab); else wm.open(w.id);
    if (w.at) wm.float(w.id, w.at);
  }
}

/* The startsOpen row the player opened themselves, by account: it stays in every hunt and on every hero's screen until they shut it. */
const ASKED = new WeakMap();
/* ?ui=iron: it outlives a reload of this tab (hunting review 2026-12-23: an open Chat was gone after one), with the hunt it was opened in ('' in town). */
const KEPT = 'hr-asked-open';
const tabOf = (ctx) => { const win = uiIron(ctx.doc) ? ctx.doc.defaultView : null; return (win && win.HearthriseStorage && win.HearthriseStorage.session) || null; };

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
  const huntId = () => { const h = huntOf(of().ctx.character); return h && !h.ended ? h.sessionId : ''; };
  const kept = () => { const tab = tabOf(of().ctx); return ((tab && tab.get(KEPT)) || ' ').split(' '); };
  const note = (id, inHunt) => {
    if (id) ASKED.set(key(), id); else ASKED.delete(key());
    const tab = tabOf(of().ctx), v = id ? id + ' ' + (inHunt ? huntId() : '') : '';
    if (!tab || (tab.get(KEPT) || '') === v) return;
    if (v) tab.set(KEPT, v); else tab.remove(KEPT);
  };
  return {
    /** ?ui=iron: did the player open this row themselves, before a reload too? Then it opens with the shell, in a hunt or in town. */
    asked(row) {
      if (!tabOf(of().ctx)) return false;
      if (!ASKED.has(key()) && kept()[0]) ASKED.set(key(), kept()[0]);
      return ASKED.get(key()) === row.id;
    },
    /** The player opened or shut a startsOpen row (window-manager.js keep); the shell's own setting aside is no pick. */
    keep(id, open) {
      if (quiet) return;
      note(open ? id : '', was);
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
      now = hunting && kept()[1] && kept()[1] === huntId() ? kept()[0] : '';
      if (!hunting && out) { out = ''; later(() => of().wm.openAtStart((row) => startShut(of().ctx, row))); }
    },
    /** A home window in a hunt: true when it steps aside. Only one that opens by itself does (Chat): one the player opened (a creature's
        facts), asked for or is typing in stands where it finds room. `cramped`: its home column has no room for it (QA pass 15, 1366x768
        with four seats, it slid into the middle of the fight for the whole hunt): then a Chat opened before this hunt steps aside too;
        one opened in it stands at the far end of the bar's row, never beside the panel over the fight (QA pass 16: hud.js homeAt
        with no slide in a hunt), the player's own pick, until they shut it. */
    steps(id, typing, cramped = false) {
      const { wm } = of();
      if (typing) { note(id, true); now = id; }
      if (!wm.row(id).startsOpen || now === id || (ASKED.get(key()) === id && !cramped)) return false;
      if (out !== id) { out = id; later(() => { quiet = true; try { wm.close(id); } finally { quiet = false; } }); }
      return true;
    },
  };
}
