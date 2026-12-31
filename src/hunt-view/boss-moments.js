// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/boss-moments.js — WHEN A BOSS IS ENRAGED ON SCREEN, AND HOW CAPTAIN HASK DIES (rows: src/data/boss-look.js; the scene is ./scene.js).
//
//   rage(u, kind, share, now)   ms since boss `u` was first drawn under his enrage line (his row's phases.enragePm), null while he is over it. Read from the health
//                         on screen, never from the event: a reload in the middle of it shows him enraged, without the first flare
//   fallRow(sprite)       the sprite's own death, or null: it falls as its art has it
//   fallPose(sprite, age) that death's frame `age` ms in, and `ash`, how far it has broken up (0 while it is whole)
//   bossCues(ev, row)     an event's sounds as [event, ms late]: itself, and for a boss with his own death the beats of it, his fall's own sound behind them
// Display only (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { BOSS_FALL, RAGE_LOOK, fallFrame } from '../data/boss-look.js';
import { MONSTERS } from '../data/monsters.js';

export function createBossMoments() {
  let one = null;   // { u, since }: null since, seen over his line
  return {
    rage(u, kind, share, now) {
      const line = ((MONSTERS[kind] || {}).phases || {}).enragePm;
      if (!line || share === null) return null;
      const known = one && one.u === u ? one : null;
      if (share <= 0 || share * 1000 > line) { one = { u, since: null }; return null; }
      if (!known) one = { u, since: now - RAGE_LOOK.burstMs };
      else if (known.since === null || known.since > now) known.since = now;
      return now - one.since;
    },
  };
}

export const fallRow = (sprite) => (sprite && Object.hasOwn(BOSS_FALL, sprite) ? BOSS_FALL[sprite] : null);

export function fallPose(sprite, age) {
  const row = fallRow(sprite);
  if (!row) return null;
  const { frame, ash } = fallFrame(row, Math.max(0, age));
  return { anim: row.clip, frame, dir: row.dir, diag: null, ash: ash || 0 };
}

export function bossCues(ev, row) {
  if (ev.type !== 'kill' || !row) return [[ev, 0]];
  return [...row.sounds.map(([ms, sound]) => [{ type: 'boss_fall', sound, t: ev.t }, ms]), [{ ...ev, own: true }, row.lootMs]];
}
