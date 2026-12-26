// ════════════════════════════════════════════════════════════════════════
// src/shell/last-room.js — THE ROOM A LONE HERO LEAVES FOR ITS PARTY (hunt-grounds.js `partyRoom`; Tyler 2026-12-25: "introduce the 3 recruits
// to fight gnawler").
//
// A new hero clears the Mill Cellar's first four rooms alone and comes home at Level 5, the recruits' Level. The Gnawler's room is for the party, so the
// report of that trip leads to it: Recruit 3 Heroes, then Fight the Gnawler. Display only: the engine picks the room, the server judges who may enter.
//
//   lastRoomOf(ctx, cs, cur)   the boss waiting past the trip `cur` tells ({ hunt, boss, ready }), or null; `ready`: the party stands and can go
// ════════════════════════════════════════════════════════════════════════
import { groundOfHunt } from '../data/hunt-grounds.js';
import { MONSTERS } from '../data/monsters.js';
import { summariesOf } from '../hunt-view/summary-recorder.js';
import { levelOf } from '../session/character-sections.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { recruitsOf } from '../session/recruit-sections.js';
import { exitLevel } from './hunt-list.js';

const PARTY = 4;   // the hero and the three recruits, who come together

export function lastRoomOf(ctx, cs, cur) {
  const g = cur && !cur.live && cur.hunt && cur.reason === 'outgrown' ? groundOfHunt(cur.hunt) : null;
  if (!g || !Number.isInteger(g.partyRoom)) return null;
  const boss = g.pockets[g.route[g.partyRoom]].spawns.map((s) => s.monster).find((id) => MONSTERS[id] && MONSTERS[id].boss === true);
  if (!boss) return null;
  const heroes = ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [cs];
  /* a mate that came home from there too was at the fight already */
  if (heroes.some((o) => o !== cs && summariesOf(o).some((s) => s.hunt === cur.hunt && s.at > cur.at - cur.ms))) return null;
  const at = { hunt: cur.hunt, boss }, offer = recruitsOf(cs), party = partyMembershipOf(cs), level = (levelOf(cs) || {}).level;
  if (offer && offer.ready) return { ...at, ready: false };
  /* the recruits take their seats one after another: the press waits for the last, or it sends the ones already seated (played 2026-12-25: two of four went) */
  return party && party.seats.length >= PARTY && Number.isInteger(level) && level < exitLevel(g, true) ? { ...at, ready: true } : null;
}

/** The same for the newest trip, once the party stands: what the coach leads to (launcher-coach.js, iron-steps.js), or null. */
export function roomWaiting(ctx, cs) {
  const cur = summariesOf(cs)[0], room = cur ? lastRoomOf(ctx, cs, cur) : null;
  return room && room.ready ? room : null;
}
