// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/words.js — THE SAME THINGS SAID OF A FLOOR AND OF A ROOM (?ui=iron: ./climb.js and ./catacombs.js).
//
// The two tabs are one page over two sections. Each asks its own set here (FLOOR, ROOM), so no text row is ever built from a word passed in.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../../render/player-text.js';
import { whole } from '../../../render/format.js';
import '../../../data/text/late/ascent.js';
import '../../../data/text/late/tower.js';
import '../../../data/text/late/catacomb.js';

const W = whole;
export const FLOOR = Object.freeze({
  at: (n) => t('tower.start_floor', { floor: W(n) }), drawnTo: (n, top) => t('ascent.drawn_to', { floor: W(n), top: W(top) }), foot: () => t('ascent.ledge'), left: (count) => t('ascent.floors_left', { count }),
  partyStarts: (n) => t('ascent.party_starts', { floor: W(n) }), starts: (n) => t('ascent.starts', { floor: W(n) }),
  bestTip: (name) => t('ascent.best_tip_floor', { name }), checkpointTip: () => t('ascent.checkpoint_tip_floor'), checkpointSolo: (name) => t('ascent.checkpoint_tip_solo_floor', { name }), nextTip: (name) => t('ascent.milestone_tip_floor', { name }),
  guards: (n, min) => t('ascent.guards_floor', { floor: W(n), min }), startAt: (n) => t('ascent.start_at_floor', { floor: W(n) }), startTip: (n) => t('ascent.start_tip_floor', { floor: W(n) }),
  nextKey: (metal, n) => t('ascent.next_key_floor', { metal, floor: W(n) }), nextTier: (metal, n) => t('ascent.next_tier_floor', { metal, floor: W(n) }),
  unlock: (n) => t('ascent.unlock_floor', { floor: W(n) }), need: (who, count, need, n) => t('ascent.need_floor', { who, count, need, floor: W(n) }),
  needAll: (need, n) => t('ascent.need_all_floor', { need, floor: W(n) }), needSolo: (who, need, n) => t('ascent.need_solo_floor', { who, need, floor: W(n) }),
  needs: (n) => t('ascent.needs_floor', { floor: W(n) }), held: (n) => t('ascent.held_floor', { floor: W(n) }), show: (n) => t('ascent.show_floor', { floor: W(n) }),
  startTag: (n) => t('ascent.start_tag_floor', { floor: W(n) }), deathTip: () => t('ascent.death_tip_floor'), time: () => t('ascent.time_floor'), timeKeeper: () => t('ascent.time_landing'),
  head: () => t('tower.climb_head'), after: () => t('ascent.after_climb'), start: () => t('ascent.start_floor'), enter: () => t('ascent.enter_tower'),
  now: (n) => t('ascent.now_floor', { floor: W(n) }), leave: () => t('ascent.leave_climb'), leaveAsk: () => t('ascent.leave_climb_ask'),
});
export const ROOM = Object.freeze({
  at: (n) => t('catacomb.start_room', { room: W(n) }), foot: () => t('catacomb.entrance'), left: (count) => t('ascent.rooms_left', { count }),
  partyStarts: (n) => t('ascent.party_starts_room', { room: W(n) }), starts: (n) => t('ascent.starts_room', { room: W(n) }),
  bestTip: (name) => t('ascent.best_tip_room', { name }), checkpointTip: () => t('ascent.checkpoint_tip_room'), checkpointSolo: (name) => t('ascent.checkpoint_tip_solo_room', { name }), nextTip: (name) => t('ascent.milestone_tip_room', { name }),
  guards: (n, min) => t('ascent.guards_room', { room: W(n), min }), startAt: (n) => t('ascent.start_at_room', { room: W(n) }), startTip: (n) => t('ascent.start_tip_room', { room: W(n) }),
  nextKey: (metal, n) => t('ascent.next_key_room', { metal, room: W(n) }), nextTier: (metal, n) => t('ascent.next_tier_room', { metal, room: W(n) }),
  unlock: (n) => t('ascent.unlock_room', { room: W(n) }), need: (who, count, need, n) => t('ascent.need_room', { who, count, need, room: W(n) }),
  needAll: (need, n) => t('ascent.need_all_room', { need, room: W(n) }), needSolo: (who, need, n) => t('ascent.need_solo_room', { who, need, room: W(n) }),
  needs: (n) => t('ascent.needs_room', { room: W(n) }), held: (n) => t('ascent.held_room', { room: W(n) }), show: (n) => t('ascent.show_room', { room: W(n) }),
  startTag: (n) => t('ascent.start_tag_room', { room: W(n) }), deathTip: () => t('ascent.death_tip_room'), time: () => t('ascent.time_room'), timeKeeper: () => t('ascent.time_door'),
  head: () => t('catacomb.descent_head'), after: () => t('ascent.after_descent'), start: () => t('ascent.start_room'), enter: () => t('ascent.enter_catacombs'),
  now: (n) => t('ascent.now_room', { room: W(n) }), leave: () => t('ascent.leave_descent'), leaveAsk: () => t('ascent.leave_descent_ask'),
});
