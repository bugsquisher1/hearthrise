// ════════════════════════════════════════════════════════════════════════
// src/world/pups.js — THE WOLF PUP AT ITS HERO'S HEELS (src/data/pup.js), in town and at home.
//
// Display only, like the party's walk (party-follow.js): whose pup it is and how big come from the server (the `pup` section, a town walker's look), where
// it stands is this page's own, and nothing of it is sent. It walks on its own feet (steer-local.js) at a hero's pace.
//   ITS PLACE  beside its hero, left or right on the screen: before or behind, one would cover the other. A hero walking left or right has it on the side it
//              came from. A place taken by a wall, a hero or another pup gives way to the next (PLACES); with none open it stays where it is
//   ITS LOOK   standing, it faces the camera, turned toward its hero
//   ITS ART    a set of its own, asked for with the first one in view (worn-sets.js landed); until it is in, no pup is drawn
// ════════════════════════════════════════════════════════════════════════
import { createSteer, walkClip } from './steer-local.js';
import { canStep } from './core/path.js';
import { pickFacing } from './core/facing.js';
import { breathOffset } from '../render/motion.js';
import { GRIDS } from '../data/world/art-budget.js';
import { pupAt } from '../data/pup.js';

/* steps from its hero, for a pup on the hero's east (1); mirrored for the west */
const PLACES = Object.freeze([[1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]);
/* drawn farther than this from its place (another map, a hero that was away), it stands there at once */
const JUMP_TILES = 6;
/** @returns {[number, number]} */
const tileOf = (u) => [Math.round(u.x), Math.round(u.y)];

/** The open tile beside a hero on [x, y] for a pup that keeps to `side` (1 east, -1 west), or null. Pure. */
export function besideHero(map, [x, y], side, taken) {
  for (const [dx, dy] of PLACES) {
    const to = [x + dx * side, y + dy];
    if (canStep(map.mask, map.w, map.h, x, y, dx * side, dy) && !taken.has(to.join())) return to;
  }
  return null;
}

/** @param {{landed: (set: string) => boolean}} o  worn-sets.js landed */
export function createPups(o) {
  const feet = new Map();   // hero -> { steer, goal: 'x,y', side, was: where its hero stood when the goal was picked, seat }
  let onMap = null;
  return {
    /**
     * @param {object} map  the compiled town or home map
     * @param {object} hero  the viewed hero as drawn, `pup` its size or null
     * @param {object[]} units  everyone else drawn, a hero with a pup carrying `pup`
     * @param {object} sprites  the map's sprite book
     * @param {number} now  ms
     * @returns {object[]} the pups to draw
     */
    frame(map, hero, units, sprites, now) {
      if (onMap !== map) { feet.clear(); onMap = map; }
      /** @type {[string, any][]} */
      const owners = [];
      if (pupAt(hero.pup)) owners.push(['me', hero]);
      for (const u of units) if (pupAt(u.pup) && u.ref && u.ref.player) owners.push([u.ref.player.id + ':' + u.ref.player.slot, u]);
      if (!owners.length) { feet.clear(); return owners; }
      if (!o.landed('pup')) return [];
      const T = map.T || GRIDS.base.T, onPixel = (v) => Math.round(v * T) / T, live = new Set(), out = [];
      let stood = null;
      for (const [key, u] of owners) {
        live.add(key);
        const at = tileOf(u), was = at.join() + u.dir, id = pupAt(u.pup).sprite;
        let f = feet.get(key);
        if (!f || f.was !== was) {
          stood = stood || [hero, ...units].filter((x) => x.ref || x === hero).map((x) => tileOf(x).join());
          const taken = new Set(stood);
          for (const [k, x] of feet) if (k !== key) taken.add(x.goal);
          const side = u.dir === 'e' ? -1 : u.dir === 'w' ? 1 : f ? f.side : 1, to = besideHero(map, at, side, taken);
          if (!f && !to) continue;   // no room beside it yet
          const c = f && f.steer.cell();
          if (!f || (to && Math.hypot(c[0] - to[0], c[1] - to[1]) > JUMP_TILES)) { f = { steer: createSteer(map, to), goal: to.join(), side, was, seat: feet.size + 1 }; feet.set(key, f); }
          else if (to && f.goal !== to.join()) { f.goal = to.join(); f.steer.walkTo(to, now, false); }
          f.side = side; f.was = was;
        }
        const s = f.steer.step(now), { anim, age } = walkClip(sprites[id], s, f.steer.restMs(now), pickFacing);
        out.push({ id, x: onPixel(s.x), y: onPixel(s.y), dir: s.moving ? s.dir : 's', diag: s.moving ? s.diag : s.x > u.x ? 'sw' : 'se', anim, age: s.moving ? age : age + breathOffset(f.seat), pet: true });
      }
      for (const k of Array.from(feet.keys())) if (!live.has(k)) feet.delete(k);
      return out;
    },
  };
}
