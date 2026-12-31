// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-scratch.js — THE HUNTS WINDOW'S DISPLAY SCRATCH AND THE HERO IT SPEAKS FOR (./hunts.js).
//
// A party's heroes share one scratch (the picked ground, the tab, the press in flight), and the window speaks for the party's leader when
// that is one of the account's own heroes. Display only: the server judges every press, the leader's as ever. Apart from the window, whose code
// comes with its first open: the World's door and the bar pick and read a ground before it.
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf } from '../../session/party-sections.js';
import { holdAsks } from '../armed-ask.js';
import { huntRows } from '../hunt-list.js';

/* the page's first tab (hunt-iron-page.js PAGE_TABS), where the Risk and Enter stand */
const OVERVIEW = 'overview';
const SCRATCH = new WeakMap(), PARTY_SCRATCH = new Map();
/* WHERE A HERO'S SCRATCH IS KEPT: a party's heroes share ONE (final walkthrough 2026-12-22 #2: a switch to another of its heroes reset the picked
   ground, and the party went into another); a hero alone keeps its own. hunts.js scratchOf makes it, held under the window (armed-ask.js). A party just formed takes its hero's: it started
   from nothing, on the advice, so Bring All and Enter went into another ground than the one picked (the second party audit, 2026-12-27). */
export const scratchSlot = (cs) => {
  const party = partyMembershipOf(cs), own = SCRATCH.get(cs);
  if (!party) return { store: SCRATCH, key: cs };
  if (own && !PARTY_SCRATCH.has(party.id)) { PARTY_SCRATCH.set(party.id, own); SCRATCH.delete(cs); }
  return { store: PARTY_SCRATCH, key: party.id };
};

/* the window's scratch, held under it (armed-ask.js); `paged`: on a phone, the picked ground's page is open in place of the list */
export const scratchOf = (cs) => {
  const { store, key } = scratchSlot(cs);
  if (!store.has(key)) store.set(key, holdAsks('hunts', { pick: null, auto: false, pending: false, msg: '', paged: false }));
  return store.get(key);
};
/** Pick a hunt in this character's Hunts window (the World's door does, before it opens the window). */
export function pickHunt(cs, hunt) {
  const sc = cs ? scratchOf(cs) : null;
  if (sc && huntRows().some((r) => r.hunt === hunt)) { sc.pick = hunt; sc.auto = false; sc.msg = ''; sc.paged = true; sc.door = true; }
}

/**
 * THE HERO THIS WINDOW SPEAKS FOR: the hero on screen, or its party's leader when that is another of the account's own heroes (final walkthrough
 * 2026-12-22 #1: Una on screen read "Bran leads the party" with Risk and Enter off, though Bran was the player's own). The server judges the leader's
 * presses as ever. Pure over the sections.
 */
export function huntHeroOf(cs, peers) {
  const party = partyMembershipOf(cs);
  if (!party || party.isLeader) return cs;
  const lead = (Array.isArray(peers) ? peers : []).find((o) => { const q = o && o !== cs ? partyMembershipOf(o) : null; return !!q && q.id === party.id && q.isLeader; });
  return lead || cs;
}
/* the window's context with its hero the one it speaks for; the shell's own context where that is the hero on screen */
export const leadCtx = (ctx) => {
  const lead = ctx && ctx.character && typeof ctx.peers === 'function' ? huntHeroOf(ctx.character, ctx.peers()) : null;
  return !lead || lead === ctx.character ? ctx : Object.create(ctx, { character: { value: lead } });
};

/** Does the pick follow the advice: until a hand picks a line, and never while the party is on its way to the pick (played 2026-12-25: Switch Hunting Ground to
 *  Hask's Ford, and the page turned to Greenfire Smelter over "Heading to Hask's Ford"). */
export const followsAdvice = (sc) => !sc.pick || (!!sc.auto && !sc.pending && !sc.closeOnHunt);

/** A FRESH OPENING THE COACH SENT (Choose a Risk, Enter) stands on the Overview, where its Risk and Enter are, never the tab left open last
 *  (final walkthrough 2026-12-22 #7). `coached`: the ground the held coach card names, or null. */
export function coachedTab(sc, coached) {
  if (sc.opened && coached) sc.tab = OVERVIEW;
}

/** The ground this character's Hunts window has picked, or null before the window has picked one (the bar's First target in town). */
export function pickedHuntOf(cs) {
  const at = cs ? scratchSlot(cs) : null, sc = at ? at.store.get(at.key) : null;
  return sc && sc.pick ? sc.pick : null;
}

