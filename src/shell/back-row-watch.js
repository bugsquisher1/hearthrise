// ════════════════════════════════════════════════════════════════════════
// src/shell/back-row-watch.js — A BACK-ROW HERO IS CUT OFF AND NOBODY IS SET TO HELP: SAID ONCE, WITH THE WAY TO THE SLOT.
//
// A melee or javelin hero goes to a cut-off hero only by an attack set to Enemy Attacking (src/core/hunt/help.js; Tyler 2026-12-27: "it's a decision
// people need to make"), so the first time it happens the page says who is cut off and which hero could go.
//   mountBackRowWatch(account, alerts, o)   looks once a second at the hunt on screen. The same pair for CUT_OFF_MS raises the line on the hero that
//                                           could help, when it is this account's. ONCE A HERO, ever: its id is kept in that hero's saved alerts,
//                                           and moved up the list before newer ones push it out
// Display only: it reads the running prediction, and nothing is sent.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { livesOf } from '../session/hunt-sections.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { ALERTS_SEEN_MAX } from '../session/residue.js';
import { cutOffIn } from '../hunt-view/pack-hold.js';
import { alertsResidueOf } from './alert-prefs.js';

const LOOK_MS = 1000;
export const CUT_OFF_MS = 3000;
export const BACK_ROW_ID = 'backrow:1';

const seenOf = (cs) => { const s = alertsResidueOf(cs).seen; return Array.isArray(s) ? s : []; };

/* The told mark never ages out of the saved list (it keeps the newest ALERTS_SEEN_MAX). */
function keepTold(cs) {
  const seen = cs.record ? seenOf(cs) : [], i = seen.indexOf(BACK_ROW_ID);
  if (i < 0 || seen.length - i < ALERTS_SEEN_MAX / 2) return;
  cs.setResidue('alerts', { ...alertsResidueOf(cs), seen: seen.filter((id) => id !== BACK_ROW_ID).concat(BACK_ROW_ID) });
}

/** The line for the hunt `cs` shows: { key, to (the own hero that could help), text }, or null. */
export function cutOffLine(account, cs) {
  const at = cs && cs.live && typeof cs.live.peek === 'function' ? cutOffIn(cs.live.peek()) : null, p = at && partyMembershipOf(cs);
  if (!p) return null;
  const seat = (unit) => p.seats.find((s) => s.seat === (livesOf(cs).find((x) => x.unit === unit) || {}).seat) || null;
  const hero = seat(at.hero), helper = seat(at.helper);
  const to = helper && account.characters().find((o) => { const m = partyMembershipOf(o); return !!m && m.id === p.id && m.me === helper.seat; });
  if (!hero || !hero.name || !to || !helper.name) return null;
  return { key: at.hero + ':' + at.helper, to, text: t('shell.cut_off', { name: hero.name, helper: helper.name }) };
}

/** @param {{ clock?: () => number, every?: (fn: () => void) => () => void }} [o]  the test's clock and its ticks */
export function mountBackRowWatch(account, alerts, o = {}) {
  const now = o.clock || (() => performance.now());
  const every = o.every || ((fn) => { const id = setInterval(fn, LOOK_MS); return () => clearInterval(id); });
  let key = null, since = 0;
  const stop = every(() => {
    for (const cs of account.characters()) keepTold(cs);
    const line = cutOffLine(account, account.character(account.viewed)), k = line && line.key;
    if (k !== key) { key = k; since = now(); }
    if (line && now() - since >= CUT_OFF_MS) alerts.say(line.to, { id: BACK_ROW_ID, kind: 'backrow', session: null, text: line.text });
  });
  return { destroy: stop };
}
