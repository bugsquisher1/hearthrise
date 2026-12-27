// ============================================================
// src/core/arena/trial-clip.js — A BOSS TRIAL FIGHT PACKED FOR THE PAGE (src/core/hunt/death-clip.js's own shape, openClip reads it)
//
// One clip a STEP of the fight, each with every fighter's HP as it opened and as it closed, so a bar never drifts further than one step.
// It is the fight the server scored, recorded: the page never fights it again. Tiles, blows, heals and casts, and nothing else (death-clip.js KEPT).
// PURE ESM, dual-runtime.
// ============================================================
import { keptEvent, CLIP_VERSION } from '../hunt/death-clip.js';

const moved = (e) => (Number.isFinite(e.amount) ? (e.type === 'heal' ? e.amount : e.type === 'dmg' ? -e.amount : 0) : 0);

/**
 * @param {any} fight  trialFight({ keep: true })'s answer
 * @returns {{from:number,to:number,data:any}[]} instants from the fight's start
 */
export function trialClips(fight) {
  const { chunks, startMs, ms, seats } = fight, stood = new Map(), out = [];
  chunks.forEach((c, i) => {
    const next = chunks[i + 1], from = c.fromMs, to = next ? next.fromMs : startMs + ms, steps = [];
    for (const u of stood.keys()) if (!c.units[u]) stood.delete(u);
    const open = [...stood].flatMap(([u, p]) => [u, p[0], p[1], 0]);
    for (const t of c.track) { steps.push(t.u, t.x, t.y, t.atMs - from); stood.set(t.u, [t.x, t.y]); }
    const units = {};
    for (const [u, [kind, max, hp]] of Object.entries(c.units)) {
      let end = next && next.units[u] ? next.units[u][2] : Math.max(1, Math.min(max, c.events.reduce((a, e) => a + (String(e.t) === u ? moved(e) : 0), hp)));
      if (c.events.some((e) => e.type === 'kill' && String(e.t) === u)) { end = 0; stood.delete(Number(u)); }
      units[u] = [kind, max, hp, end];
    }
    out.push({ from: from - startMs, to: Math.max(to, from + 1) - startMs, data: { v: CLIP_VERSION, deaths: [], heroes: seats, units, steps: [...open, ...steps], events: c.events.map((e) => keptEvent(e, from)).filter(Boolean) } });
  });
  return out;
}
