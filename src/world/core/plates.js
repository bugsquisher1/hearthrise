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
// Floats never print over each other either (stackFloats): the newest keeps its spot and an older one it would touch is pushed
// up clear of it, so a burst reads as a column with the newest at the foot. Nor over a name: the laid plates stand first, and a
// float that would touch one rises to stand on it (qa-late-1211 a: a blow over a monster beside Hollis printed on the H of
// "Hollis"). A plate may carry a TAIL, the Bleed mark after a name (`o.tail`, px): the name stays centred and the plate's box takes the mark in,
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
 * kept before a heavy blow and a heavy blow before a light one, then the newest (the least age; of two the same age, the later
 * one), so a burst keeps its latest numbers and blows never push a Level out. A float over no unit counts to the screen's alone.
 * @param {{unit?:any, age?:number, big?:boolean, heavy?:boolean}[]} floats
 * @returns {object[]} the floats kept, in the order given
 */
export function budgetFloats(floats, perUnit = FLOATS_PER_UNIT, screen = FLOATS_ON_SCREEN) {
  const ageOf = (f) => (Number.isFinite(f.age) ? f.age : 0), rank = (f) => (f.big ? 2 : f.heavy ? 1 : 0);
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
