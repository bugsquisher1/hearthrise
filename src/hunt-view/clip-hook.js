// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/clip-hook.js — THE ANIMATION HOOK: A BLOW SWINGS, A HIT FLINCHES, A KILL FALLS.
//
// PURE. The live hunt (scene.js) draws a unit standing, walking or dead; this module
// answers which ONE-SHOT clip a standing unit plays at a client instant, and in which
// facing a dead one falls. Every clip is the server's own event drawn (CLAUDE.md §1):
//   H1 NO CLIP WITHOUT ITS EVENT. A swing is a blow event of the unit (`dmg`, `miss`, or a
//      `cast` at a foe), a flinch a `dmg` that landed on it, a fall its `kill`. A swing winds
//      up from the blow's queued event (timeline.js T15 upcoming), so its `hit` frame shows at
//      the very instant the blow's spark and number do; a blow a rebase drops takes its
//      wind-up with it, and the strike frames only show once the event has played.
//   H2 ONLY ON A FACING THE CLIP HAS (core/facing.js clipFacing): the unit's own facing, else
//      the nearest one the clip has within RULES.reach 45° steps. Nothing else plays: no
//      south clip on a unit facing north, nothing mirrored, never a blank. Where no flinch is
//      that near, the struck unit gives RULES.recoilMs of §11's 1 art px recoil instead.
//      A fall lies in the nearest facing its clip has at any distance (a body always lies).
//   H3 ONE AT A TIME: death beats a walk beats a swing beats a flinch. A swing that starts
//      while another plays waits its turn (it shows from the frame its own clock is on), so
//      a full box's blows never restart a clip mid-frame.
//   H4 A FUNCTION OF THE CLOCK: each clip's frame is (now - its start) x fps, its start fixed
//      by its event's instant, so 30 fps and 144 fps draw the same frame at the same instant.
//   H5 A SKILL READS AS SPECIAL: a blow with an ability (not 'basic') or a cast plays its role's own frame
//      order (src/data/hunt-motion.js SKILL_MOTION: a held wind-up, a held strike), its blow frame still
//      on the event's instant; a basic blow plays the clip straight.
//   H8 AN ABILITY'S OWN CLIP (hunt-motion.js ABILITY_CLIP): a look drawn with one plays it for that ability, on its own blow frame and fps.
//   H7 ONE FACING A CLIP (art director 2026-12-11): a one-shot reads its facing at the instant of the event
//      that caused it (heldAt: a swing, a cast or a skill at its blow; a flinch where its blow landed) and
//      keeps it to its last frame, so a foe walking across an octant line never turns it mid-clip. Its
//      strike frame meets the foe where the blow lands. A strike on several foes at once (a ring) keeps
//      the swing it wound up as, the first foe unless another's wind-up began sooner. Walks, idles and
//      the guard stance follow the foe.
//   H9 A STRIKE ON THE MOVE IS SHORT (2026-12-24): a walker plays its swing from the frame before the blow to the frame after it, and walks
//      the rest of the way on its own feet. The whole clip on the move slid a hero up to 5 tiles in one held pose.
//  H10 A PULL HOLDS ITS THROW (2026-12-25): a unit sliding on a chain (timeline.js T17) takes no steps. A hero on its own hook plays that throw
//      to the end, whatever it strikes on the way, and holds the last frame until it lands; what is dragged flinches or stands.
// ════════════════════════════════════════════════════════════════════════
import { clipFacing, asDirDiag } from '../world/core/facing.js';
export { clipFacing, asDirDiag };   // (the wind-up's pose reads the same rule: ./wind-clip.js)
import { isSkill } from '../session/hunt-sections.js';
export { isSkill };

export const CLIP_RULES = Object.freeze({
  reach: 1,           // a swing or flinch may turn its unit one 45° step at most (to the nearest facing it has)
  fallReach: 4,       // a fall lies in the nearest facing it has, however far round
  leadCapMs: 1000,    // the longest wind-up drawn before a blow
  aimMs: 4000,        // a standing unit faces the foe its next blow is queued at, this far ahead (two 2 s swings)
  recoilMs: 120,      // where no flinch can play: the struck sprite gives 1 art px for this long (ART_DIRECTION §11)
  moveFrames: [1, 2], // H9: the frames before and from the blow a walking unit shows of its swing
  raised: 2,          // the frame of a swing its weapon is highest in
  hitFrame: 3,        // a swing's blow frame when its clip declares none (every attack is laid with its reach on index 3)
});

/** The unit whose OWN blow `ev` is (it swings at ev.t), or null: a status tick, a follow-through's second number and a cast on a friend are no swing. */
export function swingerOf(ev, foes) {
  if (!ev || !Number.isInteger(ev.u) || !Number.isInteger(ev.t) || ev.u === ev.t) return null;
  if (ev.type === 'dmg') return ev.dot || ev.follow || ev.burst ? null : ev.u;   // (a gather's blow comes from the fire, a leap's swing is the one it lands on: big-moves.js HM-3)
  if (ev.type === 'miss') return ev.burst ? null : ev.u;
  if (ev.type === 'cast') return !ev.leap && foes(ev.u, ev.t) ? ev.u : null;
  return null;
}

/** The unit a blow `ev` struck hard enough to flinch (a landed blow, never a status tick), or null. */
export function struckBy(ev) {
  return ev && ev.type === 'dmg' && Number.isInteger(ev.t) && ev.amount > 0 && !ev.dot ? ev.t : null;
}

/** The pose of a hero in the air (big-moves.js): its weapon raised (CLIP_RULES.raised), until the swing `shot` it lands on (clipAt's answer, or null) comes down. */
export function airPose(clip, shot, f) {
  if (shot && shot.anim && shot.frame >= CLIP_RULES.raised) return shot;
  const face = clip && clipFacing(clip.dirs, f.dir, f.diag, CLIP_RULES.reach, f.hx, f.hy);
  return face ? Object.assign({ anim: 'attack', frame: CLIP_RULES.raised }, asDirDiag(face)) : shot;
}

/* How long a one-shot clip runs (ms) on its longest facing, and where its blow lands. */
function spanOf(book, id, clip, name) {
  let n = 0;
  for (const d of Object.keys(clip.dirs || {})) n = Math.max(n, book.frames(id, name, d));
  return (n * 1000) / clip.fps;
}

/**
 * @param {{book: object, timeline: object, foes: (u: number, t: number) => boolean, motion?: (u: number) => (string|null), clip?: (ev: object) => (string|null)}} o
 *   book      the world's sprite book (core/book.js): clips, fps, frame counts
 *   timeline  the character's timeline (clientAt, upcoming, positionAt)
 *   foes      are units u and t on opposite sides (a cast at t is a blow)
 *   motion    (u) => unit u's skill frame order (H5), or null: it swings every blow straight
 *   clip      (ev) => the clip of its own blow `ev` plays where the look has it (H8), or null
 */
export function createClipHook(o) {
  const { book } = o, tl = o.timeline;
  const swung = new Map();     // unit -> [{ t, at, seq }]: the blows of its last strike PLAYED (client ms of the blow; a ring's every foe)
  const faced = new Map();     // unit -> { t, at }: the last unit it acted on, a friend it healed too (what it faces)
  const threw = new Map();     // unit -> the last blow it threw that has a clip of its own (H8), kept past its next blow (H10)
  const struck = new Map();    // unit -> { at, dx, dy }: the last blow that landed on it
  let ahead = new Map();       // unit -> [{ t, at }]: its blows still queued within leadCapMs (this frame's look)
  let aim = new Map();         // unit -> { t, at }: its NEXT blow queued within aimMs (this frame's look): the foe it is about to fight

  const clipOf = (id, name) => { const s = book.sprite(id); const c = s && s.anims && s.anims[name]; return c && c.fps > 0 ? c : null; };
  /* sprite id -> its swing's { lead, span, fps } (or null): read once from the book, not per unit per frame */
  const swings = new Map();
  function swingOf(id, seq, clip) {
    /* H6: a skill blow plays the sprite's own drawn `skill` clip straight when it has one (its signature motion), else the held order */
    const own = clip && clipOf(id, clip) ? clip : seq && clipOf(id, 'skill') ? 'skill' : null;
    if (own) seq = null;
    const key = own ? id + '|' + own : seq ? id + '|' + seq.join(',') : id;
    if (swings.has(key)) return swings.get(key);
    const name = own || 'attack';
    const c = clipOf(id, name);
    const hit = c && Number.isInteger(c.hit) ? c.hit : CLIP_RULES.hitFrame;
    /* H5: a skill's order lands its blow on the first place the clip's blow frame shows */
    const k = seq ? seq.indexOf(hit) : -1;
    const use = k >= 0 ? seq : null;
    const lead = c ? Math.min(CLIP_RULES.leadCapMs, ((use ? k : hit) * 1000) / c.fps) : 0;
    const v = c ? { lead, span: use ? (use.length * 1000) / c.fps : spanOf(book, id, c, name), fps: c.fps, seq: use, name } : null;
    swings.set(key, v);
    return v;
  }
  /* A swing's clip window [start, end) for sprite `id`: its wind-up ends on the blow. */
  function windowOf(id, x) {
    const s = swingOf(id, x.seq || null, x.clip || null);
    return s ? { start: x.at - s.lead, end: x.at - s.lead + s.span, fps: s.fps, seq: s.seq, name: s.name } : null;
  }
  const seqOf = (u, ev) => (isSkill(ev) && typeof o.motion === 'function' ? o.motion(u) || null : null);

  const clipFor = (ev) => (typeof o.clip === 'function' ? o.clip(ev) || null : null);

  return {
    /** Event `ev` played at client time `at` (scene.js onEvent, in event order): a blow is a swing, and any act on another unit is what it faces. */
    played(ev, at) {
      if (!ev || !Number.isInteger(ev.u) || !Number.isInteger(ev.t) || ev.u === ev.t) return;
      if (ev.type === 'dmg' || ev.type === 'miss' || ev.type === 'cast') faced.set(ev.u, { t: ev.t, at });
      const u = swingerOf(ev, o.foes);
      if (u === null) return;
      /* H7: the blows of one strike share its instant (a ring's every foe): all of them stay, so it plays the swing it wound up as */
      const s = swung.get(u), x = { t: ev.t, at, seq: seqOf(u, ev), clip: clipFor(ev) };
      if (x.clip) threw.set(u, x);
      if (s && s[0].at === at) s.push(x); else swung.set(u, [x]);
    },
    /** A blow landed on `u` at client time `at`, coming from (dx, dy) (whole art px away from the blow). */
    hit(u, at, dx, dy) { struck.set(u, { at, dx, dy }); },
    /** Once per frame, before any unit: the blows still queued close enough to wind up (H1). */
    look(now) {
      ahead = new Map();
      aim = new Map();
      if (typeof tl.upcoming !== 'function') return;
      for (const ev of tl.upcoming(now, CLIP_RULES.leadCapMs)) {
        const u = swingerOf(ev, o.foes);
        const at = u === null ? null : tl.clientAt(ev.atMs);
        if (at === null) continue;
        if (!ahead.has(u)) ahead.set(u, []);
        ahead.get(u).push({ t: ev.t, at, seq: seqOf(u, ev), clip: clipFor(ev) });
      }
      for (const ev of tl.upcoming(now, CLIP_RULES.aimMs)) {
        const u = swingerOf(ev, o.foes);
        if (u === null || aim.has(u)) continue;
        const at = tl.clientAt(ev.atMs);
        if (at !== null) aim.set(u, { t: ev.t, at });
      }
    },
    /**
     * The swing unit `u` (drawn as sprite `id`) is in at `now`: the one whose clip window holds now and started first
     * (H3), with its window; else null. `last` is the unit's last played blow (what a standing unit faces).
     */
    swingAt(u, id, now) {
      const list = (swung.get(u) || []).concat(ahead.get(u) || []);
      let best = null;
      for (const x of list) {
        const w = windowOf(id, x);
        if (w && now >= w.start && now < w.end && (!best || w.start < best.w.start)) best = { t: x.t, at: x.at, w };
      }
      return best;
    },
    /** H10: the throw that unit `u` (drawn as sprite `id`), caught at client time `caught`, slides on (swingAt's answer), or null: it was dragged. */
    throwAt(u, id, caught) {
      const x = threw.get(u), w = x && Math.abs(x.at - caught) < 1 ? windowOf(id, x) : null;
      return w ? { t: x.t, at: x.at, w } : null;
    },
    /**
     * H7: the client instant the one-shot unit `u` (drawn as sprite `id`) plays at `now` reads its facing at, or null when
     * none plays (its walk or idle follows the foe). `act` is swingAt's answer as the scene keeps it (a walk may hold it back).
     */
    heldAt(u, id, now, act) {
      if (act) return act.at;
      const h = struck.get(u), c = h && now >= h.at && clipOf(id, 'hit');
      return c && now < h.at + spanOf(book, id, c, 'hit') ? h.at : null;
    },
    /** H9: may a WALKING unit show its swing `act` (swingAt's answer) at `now`? The strike itself, never its long wind-up or follow-through. */
    onTheMove(act, now) {
      const [before, after] = CLIP_RULES.moveFrames, frame = 1000 / act.w.fps;
      return now >= act.at - before * frame && now < act.at + after * frame;
    },
    /** The last unit `u` acted on (it keeps facing it between swings), or undefined. */
    last: (u) => faced.get(u),
    /** The foe `u`'s next queued blow is at (this frame's look), or undefined: the one it walked up to and is about to fight. */
    next: (u) => aim.get(u),
    /**
     * The one-shot clip a STANDING unit plays at `now` (H2, H3), or a recoil, or null (its idle):
     *   { anim, frame, dir, diag }  a swing ('attack') or a flinch ('hit') on a facing the clip has
     *   { recoil: [dx, dy] }          a landed blow with no flinch near enough
     * `act` is swingAt's answer for the unit; (dir, diag, hx, hy) the facing it stands in.
     * @returns {{anim?: string, frame?: number, dir?: string, diag?: string|null, recoil?: number[]}|null}
     */
    clipAt(u, id, now, act, f) {
      if (act) {
        /* H6: a skill window plays the skill clip; a facing it lacks plays the swing in the same window */
        for (const name of act.w.name !== 'attack' ? [act.w.name, 'attack'] : ['attack']) {
          const c = clipOf(id, name);
          const face = c && clipFacing(c.dirs, f.dir, f.diag, CLIP_RULES.reach, f.hx, f.hy);
          if (!face) continue;
          const i = Math.floor(((now - act.w.start) * act.w.fps) / 1000);
          const seq = act.w.seq, k = seq ? (i >= 0 && i < seq.length ? seq[i] : -1) : i;
          if (k >= 0 && k < book.frames(id, name, face)) return Object.assign({ anim: name, frame: k }, asDirDiag(face));
          break;
        }
      }
      const h = struck.get(u);
      if (!h || now < h.at) return null;
      const c = clipOf(id, 'hit');
      const face = c && clipFacing(c.dirs, f.dir, f.diag, CLIP_RULES.reach, f.hx, f.hy);
      if (face) {
        const i = Math.floor(((now - h.at) * c.fps) / 1000);
        return i < book.frames(id, 'hit', face) ? Object.assign({ anim: 'hit', frame: i }, asDirDiag(face)) : null;
      }
      return now - h.at < CLIP_RULES.recoilMs ? { recoil: [h.dx, h.dy] } : null;
    },
    /**
     * A DEAD unit `age` ms into its fall, lying the way it fell (f: the facing it fell with): its death clip in the
     * nearest facing the clip has, then its corpse frame of that same facing (else the fall's last frame, held); null
     * when the sprite has no death clip at all (scene.js greys it, or a hero keeps standing as before).
     * @returns {{anim: string, frame: number, dir: string, diag: string|null}|null}
     */
    fallAt(id, age, f) {
      const c = clipOf(id, 'death');
      const face = c && clipFacing(c.dirs, f.dir, f.diag, CLIP_RULES.fallReach, f.hx, f.hy);
      if (!face) return null;
      const n = book.frames(id, 'death', face);
      const i = Math.floor((Math.max(0, age) * c.fps) / 1000);
      const s = book.sprite(id);
      const corpse = s.anims.corpse && s.anims.corpse.dirs && s.anims.corpse.dirs[face];
      if (i >= n && corpse) return Object.assign({ anim: 'corpse', frame: 0 }, asDirDiag(face));
      return Object.assign({ anim: 'death', frame: Math.min(i, n - 1) }, asDirDiag(face));
    },
    /** Drop a unit's state (its track is gone). */
    forget(u) { swung.delete(u); threw.delete(u); faced.delete(u); struck.delete(u); },
    /** A unit the server holds alive again (a restart): its flinch is not replayed. */
    stand(u) { struck.delete(u); },
    /** Per-unit entries held (scene.js S4 bounds them with its own maps). */
    keys: () => new Set([...swung.keys(), ...faced.keys(), ...struck.keys()]),
    size: () => swung.size + faced.size + struck.size,
  };
}
