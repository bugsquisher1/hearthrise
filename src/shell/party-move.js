// ════════════════════════════════════════════════════════════════════════
// src/shell/party-move.js — THE LEADER MOVES THE WHOLE PARTY (newcomer audit 2026-12-11 #3: a leader picking another ground or Risk read
//   "Party still hunting The Sewer" with Enter off, and Rejoin put her back on the old Risk).
//
// moveOf(o)   the Hunts page's Enter for a party's leader while the party is out (../session/party-home.js partyOutOf): on another ground,
//             "Move party here"; on the ground it hunts, with a Risk picked that its hunt does not play, "Restart on Bold". The press brings
//             every own hero home (party-home.js bringPartyHome), then the party's Start goes as picked (hr_hunt_party_start). Off, with
//             the seats named, while a seat another account holds is still out (its own player leaves it). Null: the plain Enter stands.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { huntName } from '../session/party-sections.js';
import { listWords } from '../render/format.js';

/**
 * `o`: { party, follower, out (partyOutOf or null), hunt (the picked ground), risk (the Risk the party's next Start plays there, or null off
 * the Danger scale) }. Returns { words, off } or null. Pure.
 */
export function moveOf(o) {
  const { party, follower, out, hunt } = o || {};
  if (!party || follower || !out || !hunt) return null;
  const same = out.hunt === hunt;
  const risk = o.risk || null;
  if (same && (!risk || !out.risk || out.risk === risk)) return null;
  return {
    same,
    words: same ? t('hunts.move_risk', { stance: t('hunts.stance_' + risk) }) : t('hunts.move_here'),
    off: out.others.length ? t('hunts.move_off', { names: listWords(out.others, 4), ground: huntName(out.hunt) }) : '',
  };
}
