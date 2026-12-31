// ════════════════════════════════════════════════════════════════════════
// src/world/core/plates.js — WHERE EACH NAME PLATE STANDS ON SCREEN.
//
// A plate is a name, and the title its owner wears on a second line under it (Tyler 2026-11-08: "Should maybe have
// the title come under neath the name? Fingerguns / The Rat catcher (centered of course)"). Both lines are centred on
// the owner, in the plate's one size and colour (ART_DIRECTION §7 calls for no other), and the block's foot stays where a
// one-line plate's foot is: the name steps up a line, so the title never lies on the head art or the bar.
// Names never print over each other: yours first, then each plate that would touch one already placed steps up a line
// until it is clear (STEPS tries). A plate that YIELDS (a monster's name with Monster names on, src/hunt-view/scene.js)
// steps up at most YIELD_STEPS lines and is left out if it is still not clear, so a dense pull shows the names it has room
// for, each over its own monster, never a tower of them; it is laid after every plate that does not yield. A plate whose owner is (even half) on the canvas slides in from the edge rather
// than being cut. The box is the press area too: a right-click on a name, or on its title, picks its owner.
// Floats never print over each other either (placeFloats; owner 2026-12-26: "The damage numbers ... are beginning to overlap"): the first of
// a burst stands over the middle of its body, the next beside it half a line up, then the other side, then a line higher, with air between
// them, and each keeps the place it took until it fades, so no number jumps as another lands. Nor over a name: the laid plates stand first
// (qa-late-1211 a: a blow over a monster beside Hollis printed on the H of "Hollis"), and a place off every other body's health bar is taken
// before one on it. The marks without a name stack (stackFloats). A plate may carry a TAIL, the Bleed mark after a name (`o.tail`, px): the name stays centred and the plate's box takes the mark in,
// so no other name lies on it. A boss's name also keeps off the bars of the heroes beside it (`o.bars`; owner 2026-12-23: "Rat King" and
// his mark lay over two heroes' health) while a line within BAR_STEPS is clear of them. And no more stand at once than the budget (budgetFloats, ART_DIRECTION 11): a four-hero fight keeps its latest
// numbers, never a tower of them over one monster.
// PURE: the canvas backend measures the text and draws what this returns (render/canvas-backend.js overlay).
// ════════════════════════════════════════════════════════════════════════

/** Screen px between a plate's lines, and the most lines a crowded plate steps up. */
export const PLATE_GAP = 2;
export const PLATE_STEPS = 6;
export const YIELD_STEPS = 1;
export const BAR_STEPS = 3;

/**
 * @param {{text:string, title?:string|null, kind?:string, yields?:boolean, unit?:any, x:number, y:number}[]} plates  in draw order (those
 *   that yield last); x, y the anchor in screen px (y the foot of the block)
 * @param {{measure:(s:string, px:number, plate:object)=>number, px:(kind?:string, plate?:object)=>number, width:number, edge:number, tail?:(plate:object)=>number, bars?:{l:number,r:number,t:number,b:number,unit:any}[]}} o
 *   the text's width at a size, a kind's line height, the canvas width, and how far off the canvas an owner may stand and still
 *   slide its plate in; each is told the plate (the World's type or a web face draws it: render/world-type.js); `tail(plate)` the px its mark takes
 *   after the name, 0 for none; `bars` the health bars on screen as { l, r, t, b, unit }
 * @returns {{plate:object, x:number, px:number, lines:{text:string, y:number}[], box:{l:number, r:number, t:number, b:number}}[]}
 */
export function layPlates(plates, o) {
  const placed = [], out = [];
  for (const p of plates) {
    const px = o.px(p.kind, p);
    const lines = p.title ? [p.text, p.title] : [p.text];
    const half = Math.max(...lines.map((s) => o.measure(s, px, p))) / 2 + px / 3, tail = o.tail ? o.tail(p) : 0;
    const reach = tail ? Math.max(half, o.measure(p.text, px, p) / 2 + tail) : half;   // how far right of its middle it reaches, its mark with it
    const tall = lines.length * px + (lines.length - 1) * PLATE_GAP;
    const x = p.x >= -o.edge && p.x <= o.width + o.edge ? Math.max(half, Math.min(o.width - reach, p.x)) : p.x;
    const touches = (y) => placed.some((q) => x - half < q.r && x + reach > q.l && y - tall < q.b && y > q.t);
    const barred = (y) => (o.bars || []).some((q) => q.unit !== p.unit && x - half < q.r && x + reach > q.l && y - tall < q.b && y > q.t);
    let y = p.y;
    for (let k = 0; k < (p.yields ? YIELD_STEPS : PLATE_STEPS) && touches(y); k++) y -= px + PLATE_GAP;
    if (p.kind === 'foe' && o.bars) for (let k = 0, up = p.y; k <= BAR_STEPS; k++, up -= px + PLATE_GAP) if (!touches(up) && !barred(up)) { y = up; break; }
    if (p.yields && touches(y)) continue;
    const box = { l: x - half, r: x + reach, t: y - tall, b: y };
    placed.push(box);
    out.push({ plate: p, x, px, lines: lines.map((text, i) => ({ text, y: y - (lines.length - 1 - i) * (px + PLATE_GAP) })), box });
  }
  return out;
}

/** The float budget (ART_DIRECTION 11): at most this many floats over one unit, and on the screen. */
export const FLOATS_PER_UNIT = 3;
export const FLOATS_ON_SCREEN = 8;

/**
 * THE FLOAT BUDGET (ART_DIRECTION 11; qa-mid-1211 g: a four-hero fight stood five numbers on one monster and fifteen in one patch
 * of the fight, a monster's over a hero's name): the floats kept, in their order. A big one (a Level, the XP, a boss's call) is
 * kept before a heavy blow, a heavy blow before a light one and that before a faint one, then the newest (the least age; of two the same age, the later
 * one), so a burst keeps its latest numbers and blows never push a Level out. A float over no unit counts to the screen's alone.
 * @param {{unit?:any, age?:number, big?:boolean, heavy?:boolean, faint?:boolean}[]} floats
 * @returns {object[]} the floats kept, in the order given
 */
export function budgetFloats(floats, perUnit = FLOATS_PER_UNIT, screen = FLOATS_ON_SCREEN) {
  const ageOf = (f) => (Number.isFinite(f.age) ? f.age : 0), rank = (f) => (f.big ? 2 : f.heavy ? 1 : f.faint ? -1 : 0);
  const order = floats.map((_, i) => i).sort((i, j) => rank(floats[j]) - rank(floats[i]) || ageOf(floats[i]) - ageOf(floats[j]) || j - i);
  const kept = new Set(), per = new Map();
  for (const i of order) {
    if (kept.size >= screen) break;
    const u = floats[i].unit, n = u != null ? per.get(u) || 0 : 0;
    if (n >= perUnit) continue;
    if (u != null) per.set(u, n + 1);
    kept.add(i);
  }
  return floats.filter((_, i) => kept.has(i));
}

/**
 * Floats, newest first (the least age; of two the same age, the later one): each stands where it would and, while it touches
 * a name plate or a float already laid, rises until its foot is on that one's top. The plates are laid before any float and
 * never move, so a number never prints on a name: one that starts on a name stands on it, one that rises into a name from under
 * it steps over it. Every float rises at one speed, so one pushed keeps its place over the newer one for the rest of its life,
 * and nothing jumps when the oldest fades (nothing is laid over it).
 * @param {{l:number, r:number, t:number, b:number, age?:number}[]} boxes  each float's box in screen px where it would stand
 * @param {{l:number, r:number, t:number, b:number}[]} [plates]  the laid name plates' boxes (layPlates `box`), in screen px
 * @returns {number[]} how far up each one is pushed (screen px, 0 or more), in the boxes' order
 */
export function stackFloats(boxes, plates = []) {
  const ageOf = (i) => (Number.isFinite(boxes[i].age) ? boxes[i].age : 0);
  const order = boxes.map((_, i) => i).sort((i, j) => ageOf(i) - ageOf(j) || j - i);
  const laid = plates.map((q) => ({ l: q.l, r: q.r, t: q.t, b: q.b })), up = boxes.map(() => 0);
  for (const i of order) {
    const b = boxes[i];
    let d = 0;
    for (let moved = true; moved;) {
      moved = false;
      for (const q of laid) if (b.l < q.r && b.r > q.l && b.t - d < q.b && b.b - d > q.t) { d = b.b - q.t; moved = true; }
    }
    up[i] = d;
    laid.push({ l: b.l, r: b.r, t: b.t - d, b: b.b - d });
  }
  return up;
}

/** A burst's first three places, [side, lines up]: the middle, then half a line up on either side; a side is far enough to clear the widest float over the
 *  same body. Past them a float takes the nearest clear place around its body, under its head too, never low
 *  on the body beside it: on its own body it says whose it is better than a line high over it. A word (an ability, a supply) looks from a line up, and leaves the foot to the numbers. */
const FAN = Object.freeze([[0, 0], [1, 0.5], [-1, 0.5]]);
const LOW = 26;   // art px under its first place: the middle of a short body
const ROWS = Object.freeze([-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3]);
/* a word beside its body: the lines down from its first place it tries */
const DOWN = Object.freeze([1, 2, 0]);
const COLUMNS = Object.freeze([0, 1 / 3, -1 / 3, 2 / 3, -2 / 3, 1, -1]);

/**
 * Where each float stands. The oldest is placed first and keeps the place it took (`mem`), so a number being read never moves for a new one;
 * of two the same age a big one goes first, then a heavy one, then the earlier. A new one takes the FAN's first place, then the nearest one, that is
 * clear of every name and every float, a place on another body's health bar counting as a line further; with none clear it rises over the middle until it is.
 * A WORD that would stand on somebody else's body (`bodies`: a party in a column) stands beside its own instead, right then left, where that covers fewer.
 * Every float rises at one speed, so two clear of each other stay clear while their bodies stand; one a walk brings within half the air is placed again.
 * @param {{id?:any, unit?:any, l:number, r:number, t:number, b:number, age?:number, rest?:number, big?:boolean, heavy?:boolean, faint?:boolean, word?:boolean}[]} boxes  each
 *   float's box in screen px over the middle of its body, and how far it still rises (`rest`): it is placed clear of the names on its whole way up
 * @param {{plates?:{l:number, r:number, t:number, b:number}[], bars?:{l:number, r:number, t:number, b:number, unit?:any}[], bodies?:{l:number, r:number, t:number, b:number, unit?:any}[], gapX?:number,
 *   gapY?:number, reach?:number, unit?:number, mem?:Map<any, {side:number, up:number}>}} [o]  the laid names; the health bars; the air
 *   between two floats; the furthest a float may stand to the side of its body (a long word only rises); the screen px of one art px, which
 *   `mem` is kept in so a zoom moves nothing; the places taken, by float id, rewritten to the floats given
 * @returns {{dx:number, up:number}[]} how far aside and up each one stands (screen px), in the boxes' order
 */
export function placeFloats(boxes, o = {}) {
  const { plates = [], bars = [], bodies = [], gapX = 0, gapY = 0, reach = Infinity, unit = 1, mem = new Map() } = o;
  const ageOf = (b) => (Number.isFinite(b.age) ? b.age : 0), rank = (b) => (b.big ? 2 : b.heavy ? 1 : b.faint ? -1 : 0);
  const order = boxes.map((_, i) => i).sort((i, j) => ageOf(boxes[j]) - ageOf(boxes[i]) || rank(boxes[j]) - rank(boxes[i]) || i - j);
  const laid = [], out = boxes.map(() => ({ dx: 0, up: 0 })), next = new Map();
  for (const i of order) {
    const b = boxes[i], w = b.r - b.l, h = b.b - b.t;
    const on = (list, dx, up, gx, gy) => list.find((q) => b.l + dx < q.r + gx && b.r + dx > q.l - gx && b.t - up < q.b + gy && b.b - up > q.t - gy);
    const names = (dx, up, rest) => plates.find((q) => b.l + dx < q.r && b.r + dx > q.l && b.t - up - rest < q.b && b.b - up > q.t);
    const clear = (dx, up, air = 1, rest = b.rest || 0) => !names(dx, up, rest) && !on(laid, dx, up, gapX * air, gapY * air);
    const others = bars.filter((q) => q.unit === undefined || q.unit !== b.unit);
    const had = b.id === undefined ? undefined : mem.get(b.id);
    let at = had && clear(had.side * unit, had.up * unit, 0.5, 0) ? { dx: had.side * unit, up: had.up * unit } : null;
    if (!at) {
      const kin = laid.filter((q) => b.unit !== undefined && q.unit === b.unit), side = Math.ceil(kin.reduce((m, q) => Math.max(m, (q.r - q.l + w) / 2), w) + 2 * gapX);   // twice the air: 43 11 56 side by side read as one number
      const line = h + gapY, foot = b.word ? line : 0, ok = (p) => Math.abs(p.dx) <= reach && clear(p.dx, p.up);
      const far = (p) => Math.hypot(p.dx, (p.up - foot) * (p.up < foot ? 1.5 : 1.3)) + (on(others, p.dx, p.up, 0, 0) ? line : 0);
      const fan = (b.word ? [] : FAN).map(([s, k]) => ({ dx: s * side, up: Math.ceil(k * line) }));
      at = fan.find((p) => ok(p) && !on(others, p.dx, p.up, 0, 0)) || null;
      if (!at) {
        const wide = Number.isFinite(reach) ? reach : 2 * side;
        for (const k of ROWS) for (const c of COLUMNS) {
          const q = { dx: Math.round(c * wide), up: Math.ceil(k * line) };
          if (q.up < 0 && (Math.abs(q.dx) > w / 2 || q.up < -LOW * unit)) continue;   // low and aside, or lower still, is the next body
          if (ok(q) && (!at || far(q) < far(at))) at = q;
        }
      }
    }
    if (!at) {
      let up = 0;
      for (let q, n = 0; n <= plates.length + laid.length; n++) {   // each step passes one name or number for good, so it ends
        if ((q = names(0, up, b.rest || 0))) up = Math.ceil(b.b - q.t);
        else if ((q = on(laid, 0, up, gapX, gapY))) up = Math.ceil(b.b - q.t + gapY);
        else break;
      }
      at = { dx: 0, up };
    }
    if (b.word && bodies.length && !(had && at.dx === had.side * unit && at.up === had.up * unit)) {
      const covers = (p) => bodies.reduce((n, q) => n + (b.l + p.dx < q.r && b.r + p.dx > q.l && b.t - p.up < q.b && b.b - p.up > q.t ? 1 : 0), 0);
      const own = bodies.find((q) => q.unit === b.unit), aside = Math.ceil((w + (own ? own.r - own.l : 0)) / 2 + gapX / 2);
      let least = covers(at);
      for (const k of DOWN) for (const s of [1, -1]) {
        const p = { dx: s * aside, up: -Math.ceil(k * (h + gapY)) }, n = least ? covers(p) : 0;
        if (n < least && clear(p.dx, p.up)) { at = p; least = n; }
      }
    }
    out[i] = at;
    laid.push({ l: b.l + at.dx, r: b.r + at.dx, t: b.t - at.up, b: b.b - at.up, unit: b.unit });
    if (b.id !== undefined) next.set(b.id, { side: at.dx / unit, up: at.up / unit });
  }
  mem.clear();
  for (const [k, v] of next) mem.set(k, v);
  return out;
}

/** Does float `f` stay bright as the fight dims round the bodies `fallen` (unit ids)? A kill, the words over a fallen boss, and the blow that did it. */
export const staysLit = (f, fallen) => f.kind === 'kill' || (f.unit === undefined ? !!f.big : /^(hurt|hit|crit)$/.test(f.kind) && fallen.includes(f.unit));
