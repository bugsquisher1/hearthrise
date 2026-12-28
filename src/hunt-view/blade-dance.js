// src/hunt-view/blade-dance.js - WHERE A HERO'S SPIRIT BLADES ARE DRAWN (src/data/spirit-blades.js; the pixels: src/render/spirit-blade-marks.js).
//
// Display only: read from the server's events and the frame's clock, written nowhere. The engine sends a blade out for so long
// (src/core/hunt/spirit-blades.js), and so is it drawn: out for the same time, home when it guards again.
//   SB-1 AT HOME three circle the hero, slowly, behind the back and before the chest. A basic attack is ONE attack: each blade at home darts
//        at its target, one after another, and one number rises.
//   SB-2 OUT, each ability has its own way (`WAYS`): There and Back flies through its line and cuts again on the way home, so its second number rises as it
//        comes back (holdBlades); Stuck Fast stands in its target; Wide Orbit swings wide; Three Ways sends each blade to a foe of its own;
//        Crossed Blades meet before the hero; Dead Center drops all three in one spot; Every Blade is nine, that fall on what stands near; One for Each
//        circles three allies.
//   SB-3 CALLED HOME, every blade flies in from where it is. Closed Circle: they stand upright, close round the hero, while its hits last.
//   SB-4 A RUNE COLORS THEM: orange while Burning Blades last, pale while Frozen Blades do.
//   SB-5 THE FOURTH, a Signature's, is a ghost: pale, half there, and it only darts.
//   SB-6 A blade behind the hero is behind the body on screen (`row`, core/compose.js), and one lost of sight for a while (another hero viewed) is where it would be.
import { ABILITIES } from '../data/abilities.js';
import { SPIRIT_BLADES } from '../data/spirit-blades.js';
import { ITEMS } from '../data/items.js';
import { bladePixels, burstPixels, lookOf, slitPixels, trailPixels } from '../render/spirit-blade-marks.js';

const TAU = Math.PI * 2, UP = 17, WIDE = 27, DEEP = 15, SPIN = 3.1 / 1000, CHEST = 16, MARK_MS = 320;
const FLY = 220, HOME = 360, SECOND = 640;   // ms: out to a foe, home again, There and Back's second cut
export const GHOST = 'the_fourth_blade';
const isBlade = (id) => !!(ABILITIES[id] && ABILITIES[id].disciplines && ABILITIES[id].disciplines.includes(SPIRIT_BLADES.key));
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { const k = clamp(v); return k * k * (3 - 2 * k); };
const mix = (p, q, k) => { let d = (q.a - p.a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, row: p.row + (q.row - p.row) * k, a: p.a + d * k }; };

/** SB-2: the numbers of a blade ability rise as its blades arrive. Moves the events of each cast in place: `atMs` to the instant it shows, `hitMs` the engine's
 *  own (timeline.js T18), as big-moves.js holdBlows does. */
export function holdBlades(events) {
  for (let i = 0; i < events.length; i++) {
    const c = events[i], row = c.type === 'cast' && isBlade(c.ability) ? ABILITIES[c.ability] : null;
    const wait = !row || c.shown ? 0 : row.returns ? 180 : row.darts ? FLY : c.ability === 'dead_center' ? 420 : c.ability === 'stuck_fast' ? 200 : 0;
    if (!wait) continue;
    const met = new Set(); let more = wait;
    for (let j = i + 1; j < events.length; j++) {
      const e = events[j];
      if (e.atMs !== c.atMs || e.type === 'cast' || (e.u !== c.u && /^(dmg|miss|eat|drink|target|spell)$/.test(e.type))) break;
      if (row.returns && /^(dmg|miss)$/.test(e.type)) { if (met.has(e.t)) more = SECOND; met.add(e.t); }
      if (e.hitMs === undefined) events[j] = Object.assign({}, e, { atMs: e.atMs + more, hitMs: e.atMs });
    }
    events[i] = Object.assign({}, c, { shown: true });
  }
}

/** What a worn set says of its blades: { item, ghost }, or null for one that holds none. `eq`: slot -> item id. */
export function bladesIn(eq) {
  const id = eq && typeof eq.weapon === 'string' ? eq.weapon : null;
  return id && ITEMS[id] && ITEMS[id].discipline === SPIRIT_BLADES.key ? { item: id, ghost: Object.values(eq).includes(GHOST) } : null;
}

/** What hero `u` of a read is armed with, as bladesIn says it, or null for another weapon. A party mate's metal is not told, so its are steel's. */
export function armedWith(read, u) {
  const m = read.heroes.get(u);
  return (u === read.viewed && read.blades) || (m && (m.blades || (m.weapon === SPIRIT_BLADES.key ? { item: null, ghost: false } : null))) || null;
}

/** The blades of every hero drawn this frame, as effects of the frame (core/compose.js `stands`). */
export function bladesOf(dance, now, drawn, read, isHero, alphaOf) {
  const out = [];
  for (const [u, d] of drawn) {
    if (d.under || !isHero(u)) continue;
    const arm = armedWith(read, u);
    if (!arm) continue;
    /* (they are its weapon: the Effects sliders thin them to a third, never away) */
    const alpha = Math.max(0.34, alphaOf(u)), spotOf = (v) => drawn.get(v);
    out.push({ stands: (mid) => dance.at(now, d, { ...arm, alpha, foot: (v) => { const p = spotOf(v); return p ? mid(p.x, p.y) : null; } }) });
  }
  return out;
}

/** One scene's blades: `see(ev, start)` each event once, `at(now, d, o)` hero `d`'s this frame. */
export function createBladeDance() {
  const heroes = new Map(), stands = new Map();
  const of = (u) => { let s = heroes.get(u); if (!s) heroes.set(u, s = { acts: [], basic: null, tint: null, shut: 0, recall: null, last: [], marks: [] }); return s; };
  function see(ev, start) {
    if (ev.type === 'cast' && isBlade(ev.ability)) {
      const s = of(ev.u), row = ABILITIES[ev.ability];
      if (row.recalls) { s.recall = { at: start, from: null }; s.acts = s.acts.filter((a) => ABILITIES[a.id].holds); if (ev.ability === 'called_home') s.acts.push({ id: ev.ability, at: start, end: start, slots: [], foes: [] }); }
      if (row.blades) {
        const busy = new Set(s.acts.filter((a) => a.end > start).flatMap((a) => a.slots)), order = [0, 1, 2].sort((a, b) => Number(busy.has(a)) - Number(busy.has(b)) || a - b);
        s.acts = s.acts.filter((a) => a.end > start - 2000).concat({ id: ev.ability, at: start, end: start + row.awayMs, slots: order.slice(0, row.blades), foes: Number.isInteger(ev.t) && ev.t !== ev.u ? [ev.t] : [], from: null });
      }
      return;
    }
    if (ev.type === 'dmg' || ev.type === 'miss') {
      const s = heroes.get(ev.u);
      if (ev.ability === 'basic' && !ev.dot && !ev.follow) { const q = of(ev.u); q.basic = { at: start, t: ev.t }; if (ev.type === 'dmg') for (let i = 0; i < SPIRIT_BLADES.count; i++) q.marks.push({ at: start + i * 65, t: ev.t, big: 0.5, blade: i }); return; }
      if (!s || !isBlade(ev.ability)) return;
      const act = s.acts.findLast((a) => a.id === ev.ability);
      if (act && !act.foes.includes(ev.t)) act.foes.push(ev.t);
      if (ev.type === 'dmg') s.marks.push({ at: start, t: ev.t, big: ev.ability === 'dead_center' ? 2 : 1 });
      if (s.marks.length > 24) s.marks.shift();
      return;
    }
    if (ev.type === 'status_on' || ev.type === 'status_off') {
      const on = ev.type === 'status_on';
      if (ev.status === 'burning_blades' || ev.status === 'frozen_blades') of(ev.t).tint = on ? { of: ev.status === 'burning_blades' ? 'fire' : 'ice', until: start + 10000 } : null;
      else if (ev.status === 'closed_circle') of(ev.t).shut = on ? start + 10000 : 0;
      else if (on && ev.status === 'one_for_each') for (const s of heroes.values()) { const a = s.acts.findLast((q) => q.id === 'one_for_each'); if (a && Math.abs(a.at - start) < 250 && !a.foes.includes(ev.t)) a.foes.push(ev.t); }
      return;
    }
    if (ev.type === 'counter' && ev.ok && Number.isInteger(ev.u)) { const s = heroes.get(ev.u); if (s) s.marks.push({ at: start, t: ev.u, big: 2, front: true }); }
  }

  /* Hero `d`'s blades at `now`. o: { item, ghost, alpha, foot(u) -> [x, y] art px of where unit u stands, or null } → [{ row, pixels, x, y }] */
  function at(now, d, o) {
    const s = of(d.unit), key = lookOf(o.item), tint = s.tint && s.tint.until > now ? s.tint.of : null, [HX, HY] = o.foot(d.unit), shut = s.shut > now;
    s.acts = s.acts.filter((a) => now < a.end + 900); s.marks = s.marks.filter((m) => now < m.at + MARK_MS);
    const ring = (cx, cy, a, wide, deep) => ({ x: cx + Math.cos(a) * wide, y: cy - UP + Math.sin(a) * deep, row: cy + Math.sin(a) * deep, a: Math.atan2(Math.cos(a) * deep, -Math.sin(a) * wide) });
    const n = o.ghost ? 4 : SPIRIT_BLADES.count;
    const home = (i, t) => { const a = t * SPIN + (i * TAU) / n, p = shut ? { ...ring(HX, HY, a * 0.6, 17, 9), a: -Math.PI / 2 } : ring(HX, HY, a, WIDE, DEEP); return p; };
    const chest = (u) => { const f = o.foot(u); if (f) stands.set(u, f); const p = f || stands.get(u); return p ? { x: p[0], y: p[1] - CHEST, row: p[1] + 1 } : null; };
    const point = (p, q) => Math.atan2(q.y - p.y, q.x - p.x);
    /* where blade i of act `c` is, `age` ms in; null: at home */
    function out(c, i, age, t) {
      const life = c.end - c.at, h = home(i, t), slot = c.slots.indexOf(i), from = c.from && c.from[i] ? c.from[i] : h, foe = c.foes.length ? chest(c.foes[slot % c.foes.length]) : null, back = ease((age - (life - HOME)) / HOME);
      const stick = (p, down, fly = FLY) => {   // into a foe, standing there, then home
        const a = point(from, p), k = clamp(age / fly);
        return back > 0 ? { ...mix({ ...p, a: down }, h, back), a: back < 0.8 ? point(p, h) : h.a } : k < 1 ? { ...mix({ ...from, a }, { ...p, a }, k * k), a } : { ...p, a: down };
      };
      switch (c.id) {
        case 'there_and_back': {
          const last = c.foes.length ? chest(c.foes[c.foes.length - 1]) : null;
          if (!last) return h;
          const a = point({ x: HX, y: HY - CHEST }, last), far = { x: last.x + Math.cos(a) * 26, y: last.y + Math.sin(a) * 20, row: last.row, a };
          const near = { x: HX + Math.cos(a) * 44 + Math.cos(a + 1.57) * 22, y: HY - CHEST + Math.sin(a) * 34 + Math.sin(a + 1.57) * 18, row: HY + 8, a: a + Math.PI };
          if (age < 260) return { ...mix({ ...from, a }, far, age / 260), a };
          if (age < 460) return { ...far, a: a + ease((age - 260) / 200) * Math.PI };
          if (age < 860) return { ...mix(far, near, ease((age - 460) / 400)), a: a + Math.PI };
          return mix(near, h, ease((age - 860) / (life - 860)));
        }
        case 'wide_orbit': { const k = Math.min(ease(age / 300), 1 - ease((age - life + 420) / 420)); return { ...ring(HX, HY, t * SPIN + (i * TAU) / n + ease(age / life) * TAU * 3, WIDE + 27 * k, DEEP + 19 * k) }; }
        case 'crossed_blades': {
          const side = foe && foe.x < HX ? -1 : 1, q = [{ x: 0, y: -4, a: -0.8 }, { x: 1, y: -4, a: -2.34 }, { x: 0, y: 7, a: 0 }][slot], p = { x: HX + side * (18 + q.x), y: HY - 21 + q.y, row: HY + 20, a: side > 0 ? q.a : Math.PI - q.a };
          return mix(mix(from, p, ease(age / 200)), h, back);
        }
        case 'three_ways': return foe ? stick({ ...foe, x: foe.x + (c.foes.length < 3 ? (slot - 1) * 6 : 0) }, Math.PI / 2 + (slot - 1) * 0.35) : h;
        case 'stuck_fast': return foe ? stick(foe, point(from, foe) * 0.4 + 0.6) : h;
        case 'dead_center': {
          if (!foe) return h;
          const p = { x: foe.x + (slot - 1) * 3, y: foe.y + 2, row: foe.row, a: Math.PI / 2 + (slot - 1) * 0.22 }, high = { ...p, x: foe.x + (slot - 1) * 9, y: foe.y - 46 };
          return back > 0 ? mix(p, h, back) : age < 330 ? mix(from, high, ease(age / 300)) : mix(high, p, clamp((age - 330) / 90));
        }
        case 'one_for_each': { const m = c.foes[slot], f = Number.isInteger(m) ? o.foot(m) : null; return f ? mix(mix(from, ring(f[0], f[1], t * SPIN * 1.2 + slot, 20, 11), ease(age / 300)), h, back) : h; }
        default: return h;
      }
    }
    const pose = (i, t) => {
      if (s.recall && s.recall.from && s.recall.from[i] && !(s.acts.some((a) => a.slots.includes(i) && ABILITIES[a.id].holds)) && t < s.recall.at && t > s.recall.at - 300) return s.recall.from[i];   // (a trail reads back past the call: it was out there)
      const act = s.acts.findLast((a) => a.slots.includes(i) && t >= a.at && t < a.end);
      let p = act && act.id !== 'every_blade' ? out(act, i, t - act.at, t) : home(i, t);
      if (s.recall && !act && t >= s.recall.at && t < s.recall.at + 280) { const f = s.recall.from && s.recall.from[i]; if (f) p = { ...mix(f, p, ease((t - s.recall.at) / 280)), a: point(f, p) }; }
      /* SB-1: the dart of a basic attack, one blade after another */
      const b = s.basic, q = b ? t - b.at - i * 65 + 90 : -1;
      if (!act && !shut && q >= 0 && q < 260) { const f = chest(b.t); if (f) { const a = point(p, f), k = q < 90 ? (q / 90) ** 2 : 1 - ease((q - 90) / 170), g = { ...f, x: f.x - Math.cos(a) * 5, y: f.y - 4 + i * 4 }; p = { ...mix(p, g, k), a: k > 0.15 ? a : p.a }; } }
      return p;
    };
    if (s.recall && !s.recall.from && now >= s.recall.at) s.recall.from = s.last;
    for (const a of s.acts) if (!a.from && now >= a.at) a.from = s.last;
    const got = [], put = (p, spots, m = 16, look = key) => got.push({ row: p.row, x: Math.round(p.x), y: Math.round(p.y),
      pixels: [...(spots.length > 1 && Math.hypot(spots[0][0] - spots[spots.length - 1][0], spots[0][1] - spots[spots.length - 1][1]) > 5 ? trailPixels(spots, look, tint, (o.alpha * m) / 16) : []), ...bladePixels(p.x, p.y, p.a, look, tint, Math.round(m * o.alpha))] });
    const nine = s.acts.findLast((a) => a.id === 'every_blade' && now >= a.at), last = [];
    if (nine) {   // SB-2: three become nine, circle, rise and fall
      const age = now - nine.at, life = nine.end - nine.at, up = ease((age - life + 760) / 420), fall = clamp((age - life + 200) / 200), gone = ease((age - life - 420) / 380), k = ease(age / 500);
      for (let i = 0; i < 9; i++) {
        const born = i % 3 === 0 || age > 60 + i * 45;
        if (!born || (gone >= 1 && i % 3)) continue;
        const a = now * SPIN * 1.25 + (Math.floor(i / 3) * TAU) / 3 + ((i % 3) * TAU / 9) * k, round = ring(HX, HY, a, WIDE + 15 * k, DEEP + 10 * k), f = nine.foes.length ? chest(nine.foes[i % nine.foes.length]) : null;
        const to = f ? { x: f.x + (Math.floor(i / nine.foes.length) - 1) * 7, y: f.y + 4, row: f.row, a: Math.PI / 2 } : { ...ring(HX, HY, (i * TAU) / 9, 44, 28), a: Math.PI / 2 }, high = { ...to, y: to.y - 58 };
        let p = up > 0 ? mix(round, high, up) : round;
        if (fall > 0) p = mix(high, to, fall * fall);
        const mine = i % 3 === 0 ? i / 3 : -1;
        if (gone > 0) { if (mine < 0) { put(p, [], 16 * (1 - gone)); continue; } p = mix(p, home(mine, now), gone); }
        if (mine >= 0) last[mine] = p;
        const spots = fall > 0 && fall < 1 ? [[p.x, p.y], [p.x, p.y - 14], [p.x, p.y - 28]] : gone > 0 || age > life - 760 ? [] : Array.from({ length: 5 }, (_, j) => { const r = ring(HX, HY, a - j * 0.09, WIDE + 15 * k, DEEP + 10 * k); return [r.x, r.y]; });
        put(p, spots);
        if (fall >= 1 && age - life < MARK_MS && age >= life) got.push({ row: 1e9, x: to.x, y: to.y, pixels: burstPixels(to.x, to.y, (age - life) / MARK_MS, key, tint, o.alpha) });
      }
      if (o.ghost) put(home(3, now), [], 7);
    } else for (let i = 0; i < n; i++) {
      const p = pose(i, now), spots = Array.from({ length: 6 }, (_, j) => { const q = j ? pose(i, now - j * 22) : p; return [q.x, q.y]; });
      last[i] = p;
      put(p, spots, i === 3 ? 7 : 16);
    }
    s.last = last;
    for (const m of s.marks) {
      if (now < m.at) continue;
      const p = m.front ? { x: HX + 18, y: HY - 20 } : chest(m.t), k = (now - m.at) / MARK_MS;
      if (p) got.push({ row: 1e9, x: p.x, y: p.y, pixels: [...(m.big > 1 && !m.front ? slitPixels(p.x, p.y + 6, k, key, tint, o.alpha) : []), ...burstPixels(p.x, p.y, k, key, tint, o.alpha, m.big)] });
    }
    return got.filter((g) => g.pixels.length);
  }
  return { see, at, kept: heroes, stands };
}
