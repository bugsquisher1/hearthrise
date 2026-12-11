// ════════════════════════════════════════════════════════════════════════
// src/app/party-move.js — THE PARTY GOES HOME TOGETHER (Tyler's playtest 2026-12-07: "if i click on my house, how come all my
// characters don't come here?").
//
// THE RULE (the designer, 2026-12-07): a party is one unit. When the viewed hero goes to Town or Home, every other hero of THIS ACCOUNT
// in the same party that is not out hunting goes with it. A hero out hunting stays on its hunt. Another player's hero is never moved:
// Town and Home are this account's own display scratch (src/world/store.js, never an intent, never saved), so the move can only ever
// reach the account's own open CharacterSessions (`peers`). Nothing here is sent to the server.
//
//   partyMovers(cs, peers, huntingOf)  the account's other heroes that walk with `cs`: same party, not hunting (pure)
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf } from '../session/party-sections.js';

/** The account's other heroes in `cs`'s party that are not hunting (`huntingOf(o)` true = on a hunt), in slot order. Pure. */
export function partyMovers(cs, peers, huntingOf) {
  const mine = partyMembershipOf(cs);
  if (!mine || !Array.isArray(peers)) return [];
  return peers.filter((o) => o && o !== cs && o.status !== 'closed' && (partyMembershipOf(o) || {}).id === mine.id && !huntingOf(o))
    .sort((a, b) => a.slot - b.slot);
}

