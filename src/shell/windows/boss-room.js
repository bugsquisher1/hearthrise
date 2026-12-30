// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/boss-room.js — THE BOSS'S ROOM OVER CALL OUT AND BOSS HALL (?ui=iron; the owner-approved prototype, 2026-12-23,
// art/ui-concepts/2026-12-23/boss-fights): the party on the left, the boss on the right, and behind him in the dark the adds he has not called yet.
//
//   roomFit(wide, high)     the size of src/data/boss-rooms.js a place holds, two screen px an art px
//   mountRoom(canvas, o)    o: { ground, size, boss, adds (monster ids), heroes ({ cs } an own session, or { look } a party member's), still }
//                           drawn again only for another room or another party; it moves five times a second while it is on screen
//
// The room is a saved picture in full light (tools/make-depth-scenes.mjs). Its lamps, its fires and every figure are laid on here, each figure its own
// idle frames from the world's art, in the light of the place it stands in. Display only.
// ════════════════════════════════════════════════════════════════════════
import { ROOM_SIZES, BOSS_ROOMS, PARTY_SPOTS, FLAME, floorAt } from '../../data/boss-rooms.js';
import { creatureArt } from '../../render/creature-sprite.js';
import { outfitArt, outfitMasks, drawOutfit, dyesOf } from '../../render/outfit-sprite.js';
import { heroSprite, heroDye } from '../../session/hero-look.js';
import { outfitSprite } from '../../data/hunt-outfits.js';
import { lookColors } from '../../data/outfits.js';
import { pictureOf } from './depth-scene.js';
import { breathAt } from '../../render/motion.js';
import { readsTrue } from '../../render/true-pixels.js';

const PX = 2, FRAME_MS = 200, VERSION = new URL(import.meta.url).searchParams.get('v') || '';
/* the light falls in seven steps, broken over a 4 x 4 pattern: no smooth gradient on pixel art */
const STEPS = 7, BAYER = Object.freeze([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]);
/* a figure's share of the light: a base of its own, and the lamps a little wider and weaker than on the wall behind it */
const FIGURE = Object.freeze({ base: 0.62, lamp: 0.55, reach: 1.25 }), GLOOM_TINT = Object.freeze([0.95, 0.85, 0.85]), WHITE = Object.freeze([1, 1, 1]);

/** The room a place `wide` x `high` screen px holds: the widest, then the highest that fits it, else the smallest. Pure. */
export function roomFit(wide, high) {
  let best = 's';
  for (const [size, z] of Object.entries(ROOM_SIZES)) {
    if (z.w * PX <= wide && z.h * PX <= high && (z.w > ROOM_SIZES[best].w || (z.w === ROOM_SIZES[best].w && z.h > ROOM_SIZES[best].h))) best = size;
  }
  return best;
}

const canvasOf = (doc, w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; };
const pen = (c) => c.getContext('2d', { willReadFrequently: true });
const css = (n) => '#' + n.toString(16).padStart(6, '0');

/* `canvas` in the light of `lamps` ({ x, y, r, c }), over `dark` times `tint` */
function light(canvas, dark, lamps, tint) {
  if (!readsTrue(canvas.ownerDocument)) return;
  const g = pen(canvas), d = g.getImageData(0, 0, canvas.width, canvas.height), p = d.data;
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    const i = (y * canvas.width + x) * 4;
    if (!p[i + 3]) continue;
    const sum = tint.map((v) => dark * v);
    for (const l of lamps) {
      const k = 1 - Math.hypot(x - l.x, (y - l.y) * 1.15) / l.r;
      if (k <= 0) continue;
      const q = Math.floor(k * STEPS + BAYER[(y & 3) * 4 + (x & 3)] / 16) / STEPS;
      for (let n = 0; n < 3; n++) sum[n] += q * l.c[n];
    }
    for (let n = 0; n < 3; n++) p[i + n] = Math.min(255, p[i + n] * sum[n]);
  }
  g.putImageData(d, 0, 0);
}

/* whole frames cut to the figure they hold, all alike: its feet and its place stay put from frame to frame */
function trimmed(doc, frames) {
  let a = Infinity, b = Infinity, c = -1, d = -1;
  for (const f of frames) {
    const p = pen(f).getImageData(0, 0, f.width, f.height).data;
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) if (p[(y * f.width + x) * 4 + 3] > 40) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  }
  return c < 0 ? null : frames.map((f) => { const o = canvasOf(doc, c - a + 1, d - b + 1); o.getContext('2d').drawImage(f, -a, -b); return o; });
}

/* a creature's idle frames facing the party */
function creatureFrames(doc, art, id) {
  const hit = art && art.get(id), dirs = hit && hit.row.anims.idle.dirs, at = dirs && (dirs.w || dirs.s);
  if (!at) return null;
  const [w, h] = hit.row.frame;
  return trimmed(doc, at.map(([x, y]) => { const c = canvasOf(doc, w, h); c.getContext('2d').drawImage(hit.image, x, y, w, h, 0, 0, w, h); return c; }));
}

/** The sprite and colors a seat is drawn with: its own session's, or the ones the server names for a party member, its weapon read first. Pure. */
export const lookOf = (h) => (h.cs ? { sprite: heroSprite(h.cs), dye: heroDye(h.cs) } : { sprite: outfitSprite(h.look && h.look.outfit, h.look && h.look.role, h.look && h.look.weapon), dye: (h.look && h.look.dye) || null });

/* a hero's idle frames facing the boss, in its own colors */
export async function heroFrames(doc, look) {
  const [head, body, legs, feet] = String(look.dye || '').split('.').map(Number), colors = look.dye ? lookColors(look.sprite, { head, body, legs, feet }) : null;
  const [art, masks] = await Promise.all([outfitArt(doc, VERSION, [look.sprite]), colors ? outfitMasks(doc, VERSION, [look.sprite]).catch(() => null) : null]);
  const row = art.sets.map((s) => s.manifest.sprites[look.sprite]).find(Boolean), dirs = row && row.anims.idle.dirs, n = dirs ? (dirs.e || dirs.s).length : 0, dyes = dyesOf(colors, doc), out = [];
  for (let k = 0; k < n; k++) { const c = canvasOf(doc, 1, 1); if (drawOutfit(c, art, look.sprite, { dir: 'e', scale: 1, dyes, masks, frame: k })) out.push(c); }
  return out.length ? trimmed(doc, out) : null;
}

/* the fire behind caught on a figure's edge, under it */
function rimmed(doc, lit, frame, ink) {
  const o = canvasOf(doc, lit.width, lit.height), g = o.getContext('2d');
  for (const [x, y] of [[0, 1], [2, 1], [1, 0]]) g.drawImage(frame, x, y);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = css(ink); g.fillRect(0, 0, o.width, o.height);
  g.globalCompositeOperation = 'source-over'; g.drawImage(lit, 0, 0);
  return o;
}

/* one flame of height `h` standing on (x, base) at time `t`: a tongue, two more beside a tall one */
function flame(g, x, base, h, t) {
  const tongue = (cx, high, wide, phase) => {
    [[1, 1], [0.78, 0.86], [0.5, 0.58], [0.24, 0.3]].forEach(([q, s], k) => {
      const n = Math.round(high * s);
      g.fillStyle = css(FLAME[k]);
      for (let y = 0; y < n; y++) {
        const u = y / n, w = wide * q * (u < 0.22 ? 0.72 + u * 1.27 : Math.pow(1 - (u - 0.22) / 0.78, 0.85)), at = cx + Math.sin(y / 3.6 + phase + t * 1.7) * (0.4 + u * 2.2) * Math.min(1, high / 18);
        g.fillRect(Math.round(at - w), Math.round(base - 1 - y), Math.max(1, Math.round(w * 2)), 1);
      }
    });
  };
  const high = h * (1 + 0.12 * Math.sin(t * 2.3 + x)), wide = Math.max(1.4, h * 0.2);
  if (h > 11) { tongue(x - wide * 1.05, high * 0.6, wide * 0.8, x); tongue(x + wide * 1.1, high * 0.7, wide * 0.8, x + 2); }
  tongue(x, high, wide, x + 4);
}

/* the whole party and the boss where they stand: [{ f: the lit frames, x, y, w, base, dim }], the farthest first */
function castOf(doc, room, w, h, o) {
  const F = floorAt(h), cast = [], lamps = room.lamps.map((l) => ({ x: w * l.x, y: l.top === undefined ? F - l.up : -l.top, r: l.r * FIGURE.reach, c: l.c.map((v) => v * FIGURE.lamp) }));
  const put = (frames, x, y, dim) => {
    if (!frames) return;
    /* a tall one steps forward in a low room, past its front edge if it must: its feet go out of the picture, never its head */
    const wide = frames[0].width, high = frames[0].height, base = Math.max(y, high + 3), X = Math.round(x - wide / 2) - 1, Y = base - high - 1;
    cast.push({ x: X, y: Y, w: wide, base, dim, k: cast.length, f: frames.map((f) => {
      const c = canvasOf(doc, wide + 2, high + 2);
      pen(c).drawImage(f, 1, 1);
      light(c, dim ? room.gloom : FIGURE.base, dim ? [] : lamps.map((l) => ({ ...l, x: l.x - X, y: l.y - Y })), dim ? GLOOM_TINT : WHITE);
      return dim ? rimmed(doc, c, f, room.rim) : c;
    }) });
  };
  o.adds.forEach((f, i) => put(f, w * room.adds[i % room.adds.length], F + 1 + (i % 2), true));
  o.heroes.forEach((f, i) => { const [x, down] = PARTY_SPOTS[i]; put(f, w * x, F + Math.round((h - F) * down * 0.62) + 1, false); });
  put(o.boss, w * room.boss, F + Math.round((h - F) * 0.52), false);
  return { lamps: room.lamps.map((l) => ({ x: w * l.x, y: l.top === undefined ? F - l.up : -l.top, r: l.r, c: l.c })), fires: room.fires.map((f) => [Math.round(w * f.x + f.dx), F - f.up, f.h]), cast: cast.sort((a, b) => a.base - b.base) };
}

const ROOMS = new WeakMap();   // the canvas -> { sig, paint, n, timer }
/* on screen: not another tab's, not a closed window's */
const seen = (canvas) => canvas.isConnected && canvas.getClientRects().length > 0;

function play(canvas, still) {
  const st = ROOMS.get(canvas), view = canvas.ownerDocument.defaultView;
  if (!st || !st.paint || st.timer || !view || !seen(canvas)) return;
  st.paint(st.n);
  if (still) return;
  st.timer = view.setInterval(() => {
    if (ROOMS.get(canvas) !== st || !seen(canvas)) { view.clearInterval(st.timer); st.timer = 0; return; }   // the next patch starts it again
    st.paint(++st.n);
  }, FRAME_MS);
}

export function mountRoom(canvas, o) {
  const room = BOSS_ROOMS[o.ground], z = ROOM_SIZES[o.size], doc = canvas.ownerDocument, looks = o.heroes.slice(0, PARTY_SPOTS.length).map(lookOf);
  const sig = [o.ground, o.size, o.boss, ...o.adds, ...looks.map((l) => l.sprite + '/' + (l.dye || ''))].join('|'), was = ROOMS.get(canvas);
  if (!room) return;
  if (was && was.sig === sig) { play(canvas, o.still); return; }
  if (was && was.timer) doc.defaultView.clearInterval(was.timer);
  const st = { sig, paint: null, n: 0, timer: 0 }, dark = () => doc.defaultView.getComputedStyle(doc.documentElement).getPropertyValue('--k-void').trim();
  ROOMS.set(canvas, st);
  canvas.width = z.w; canvas.height = z.h;
  canvas.style.width = z.w * PX + 'px'; canvas.style.height = z.h * PX + 'px';
  const name = 'boss-' + o.ground + '-' + o.size, ids = [o.boss, ...o.adds];
  /* the room and everybody in it come together: nobody walks in late */
  Promise.all([new Promise((ok) => { const now = pictureOf(doc, name, () => ok(pictureOf(doc, name, () => {}))); if (now) ok(now); }), creatureArt(doc, VERSION, ids).catch(() => null),
    Promise.all(looks.map((l) => heroFrames(doc, l).catch(() => null)))]).then(([picture, art, heroes]) => {
    if (ROOMS.get(canvas) !== st) return;
    const [boss, ...adds] = ids.map((id) => creatureFrames(doc, art, id)), wall = canvasOf(doc, z.w, z.h), g = canvas.getContext('2d'), shade = dark();
    const { lamps, fires, cast } = castOf(doc, room, z.w, z.h, { boss, adds, heroes });
    pen(wall).drawImage(picture, 0, 0);
    light(wall, room.dark, lamps, room.tint);
    st.paint = (n) => {
      g.drawImage(wall, 0, 0);
      for (const [x, y, h] of fires) flame(g, x, y, h, n * 0.55);
      for (const q of cast) {
        if (!q.dim) { g.globalAlpha = 0.42; g.fillStyle = shade; g.fillRect(q.x + 3, q.base - 1, q.w - 4, 2); g.fillRect(q.x + 5, q.base + 1, q.w - 8, 1); g.globalAlpha = 1; }
        g.drawImage(q.f[breathAt(n * FRAME_MS, q.k) % q.f.length], q.x, q.y);
      }
      g.fillStyle = shade; g.fillRect(0, 0, z.w, 1); g.fillRect(0, z.h - 1, z.w, 1); g.fillRect(0, 0, 1, z.h); g.fillRect(z.w - 1, 0, 1, z.h);
    };
    play(canvas, o.still);
  });
}
