// ════════════════════════════════════════════════════════════════════════
// src/shell/room-death.js — WHAT A BOSS ROOM CAN COST, SAID BEFORE THE PRESS (QA pass 11 F1, designer; 12-targets section 15).
//
// The room's Risk holds in it (spec BR-1, 12-targets 15.2; src/core/hunt/room-fall.js): on Careful and Steady the party falls back before a death,
// at the stance's own line (the holding tank at its own, lower one), and on Bold it can die. The panel says which before the press and inside its confirm (QA pass 11: it said "Cost: no
// gold" over a death of 170,019 Level XP), a death in the words and the numbers of a Bold ground's page (hunt-list.js dieWords: the engine's own
// loss, the server's Blessing cut): this hero, then each own hero of the party that would walk in. Display only.
//   roomDeathLines(ctx, party, risk)   the labels, in order; `risk` the room's, null: another account's leader picks it
// ════════════════════════════════════════════════════════════════════════
import { dieWords, seatDieWords } from './hunt-list.js';
import { blessingWords } from './hunt-go.js';
import { blessingsOf, nameOf } from '../session/item-sections.js';
import { levelOf } from '../session/character-sections.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { t } from '../render/player-text.js';
import { RISKS, HOLDER } from '../data/danger.js';

/* A hero's death as the page's rule reads it: its Level, its Level XP and the cut its held Blessings make, all the server's. */
function stakeOf(cs) {
  const lv = levelOf(cs), b = blessingsOf(cs);
  return { level: lv ? lv.level : null, xp: lv && Number.isInteger(lv.xp) ? lv.xp : null, cut: b ? b.permille : 0 };
}

/** The lines: on a Risk that falls back, where it does; on one that can kill, this hero's death, its Blessings, then each own hero of `party` beside it. */
export function roomDeathLines(ctx, party, risk) {
  if (!risk) return [t('hunts.room_leader')];
  if (RISKS[risk].breakOff !== false) return [t('hunts.room_safe', { pct: RISKS[risk].fallPm / 10, tank: Math.floor(RISKS[risk].fallPm * HOLDER.linePm / 10000) })];
  const cs = ctx.character, me = stakeOf(cs), out = [t('hunts.room_die')];
  if (me.level !== null) out.push(dieWords(me.level, me.cut, me.xp));
  const bless = blessingsOf(cs);
  const said = blessingWords(bless) || (bless && bless.tiers.length && !bless.tiers.some((r) => r.held) ? t('prep.blessings_none') : '');
  if (said) out.push(said);
  const peers = party && typeof ctx.peers === 'function' ? ctx.peers() || [] : [];
  for (const p of peers) {
    if (!p || p === cs || (partyMembershipOf(p) || {}).id !== party.id) continue;
    const s = stakeOf(p);
    if (s.xp !== null) out.push(seatDieWords(nameOf(p) || t('away.your_hero'), s.cut, s.xp));
  }
  return out;
}
