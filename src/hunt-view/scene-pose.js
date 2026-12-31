/* WHERE A HUNT'S UNIT STANDS AND WHICH WAY IT FACES (split out of scene.js by job: pure helpers, no scene state).
   The scene (scene.js) asks them each frame; nothing here holds or writes anything. */
import { groundOfHunt } from '../data/hunt-grounds.js';
import { ENGAGED_MS } from '../data/hunt-motion.js';
import { FIGHT_RADIUS_TILES } from '../render/fight-framing.js';
import { breathFrame } from '../render/motion.js';

/* The ground's first start tile, standing (the hero before its first window). */
export function entranceOf(huntId) {
  const g = huntId ? groundOfHunt(huntId) : null;
  const t = g && g.start && g.start[0];
  return t ? { x: t[0], y: t[1], moving: false, d: 0, hx: 0, hy: 1 } : null;
}

/**
 * A STANDING UNIT BREATHES (render/motion.js: slowly, resting between breaths), one frame edge for everyone on screen, so a hunt held
 * still paints at one rate however many stand in it (frame-sig.js holds every frame between two edges). Each unit is at its own place in the
 * breath, so a pack never breathes in step. A flier's wings are no breath: its clip turns at its own rate. A one-frame idle asks for no paint.
 */
export function idleFrame(sprite, now, u) {
  const at = breathFrame(sprite, now, u), idle = sprite && sprite.anims && sprite.anims.idle;
  return at !== null ? at : idle && idle.fps ? Math.floor((now * idle.fps) / 1000) + u : 0;
}

/** The facing of a heading: the cardinal (larger axis; east/west on a tie) and the diagonal, if any. */
export function facingOf(dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (!ax && !ay) return { dir: 's', diag: null };
  const dir = ax >= ay ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n');
  const diag = ax && ay && Math.min(ax, ay) / Math.max(ax, ay) >= Math.tan(Math.PI / 8) ? (dy > 0 ? 's' : 'n') + (dx > 0 ? 'e' : 'w') : null;
  return { dir, diag };
}

/* S15 A BOSS KEEPS ITS FACE IN THE FIGHT, AND NEVER HIDES A HERO: its body is as wide as three tiles, so a foe up and to one side stands beside it,
   not behind. Standing or striking it turns side on to that foe, where its back would show for a whole fight. By sprite class, the tiles from its middle
   to a hero's that keep the hero in sight (stand-aside.js A4). */
export const BIG_BODIES = Object.freeze({ boss: 1.6, champion: 1.4, miniboss: 1.4 });
export const sideOn = (f, big) => (!big || !f.diag ? f : f.diag[0] === 'n' ? { dir: f.diag[1], diag: null } : { dir: 's', diag: null });

/* S13 HOW A HERO STANDS IN A FIGHT (src/data/hunt-motion.js STANCE): an aim-only shooter looses only on the facings its clip raises
   the bow on, turned to the side its foe is on (hx, hy toward it); `was` the side it last shot to (a foe straight above or below keeps it). */
export function aimSide(aim, hx, hy, was) {
  /* the cardinal nearest its foe when the clip raises the bow there, else the side the foe is on */
  const card = Math.abs(hy) > Math.abs(hx) ? (hy > 0 ? 's' : 'n') : null;
  return card && aim.includes(card) ? card : hx > 0 ? 'e' : hx < 0 ? 'w' : was || 'e';
}

/**
 * S13: a guard holder standing engaged and not swinging holds its guard frame: { anim, frame }, or null (its idle).
 * o: { dir, diag, clips, frames(anim, dir), next (the blow it has queued), was (its last, { at }), now }.
 */
export function guardPose(guard, o) {
  const { dir, diag, clips, was, now } = o;
  const engaged = !!o.next || (!!was && now >= was.at && now - was.at < ENGAGED_MS);
  /* only on a cardinal facing: the attack clip has no diagonals, and a diagonal unit keeps its idle (clip-hook.js H2).
     A sprite with a drawn `guard` clip raises its shield through it after a blow and holds the last frame. */
  if (!engaged || diag) return null;
  const gn = clips.guard && clips.guard.dirs && clips.guard.dirs[dir] ? o.frames('guard', dir) : 0;
  let anim = null, frame = 0;
  if (gn > 0) {
    const fps = clips.guard.fps || 10;
    anim = 'guard'; frame = was && now >= was.at ? Math.min(gn - 1, Math.floor(((now - was.at) * fps) / 1000)) : gn - 1;
  } else if (Number.isInteger(guard[dir]) && guard[dir] < o.frames('attack', dir)) { anim = 'attack'; frame = guard[dir]; }
  return anim ? { anim, frame } : null;
}

  /* THE FIGHT the camera frames (core/camera.js fightLook): every standing monster and party member near the viewed hero, drawn where it stands.
     With none of them a monster up and about, `ahead` (tiles) is what it looks to: the pack at rest it walks to (pack-life.js PL2) */
export function fightOf(hero, units, isHero, ahead = null, fallen = null) {
  const near = hero ? units.filter((d) => !d.under && Math.max(Math.abs(d.x - hero.x), Math.abs(d.y - hero.y)) <= FIGHT_RADIUS_TILES) : [];
  const fight = near.flatMap((d) => (isHero(d.unit) ? [d, d] : [d]).map((q) => ({ x: q.x, y: q.y })));   // a party member counts twice: the camera keeps its own party in view first
  /* ...and its monsters alone, whose middle the camera keeps in view however far the viewed hero stands back (core/camera.js fightFit) */
  const spots = (list) => list.map((d) => ({ x: d.x, y: d.y })), foes = near.filter((d) => !isHero(d.unit)).map((d) => ({ x: d.x, y: d.y, id: d.id })), mates = spots(near.filter((d) => isHero(d.unit)));   // the party beside it: camera.js partyLift
  const way = !!ahead && foes.every((f) => ahead.some((s) => Math.hypot(s.x - f.x, s.y - f.y) < 3));   // on the way to a pack at rest, none but its own near
  if (fallen && hero && Math.max(Math.abs(fallen.x - hero.x), Math.abs(fallen.y - hero.y)) <= FIGHT_RADIUS_TILES) return { fight: [fallen], foes, mates, way: false };   // a boss just fell: the camera stays on him
  return { fight: way ? ahead : fight, foes, mates, way };
}
